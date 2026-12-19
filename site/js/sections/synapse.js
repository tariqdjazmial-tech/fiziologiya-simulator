/* ===== synapse: Нервно-мускулен синапс — хибридно надграждане (модел, пресети, урок, тест, речник, експерименти, EN) =====
   Спецификация: design/topics/synapse/spec.json. Модел: design/topics/synapse/model-ref.js (буквално).
   Старият изглед viewSynapse (вградено 3D на крайната пластинка, плъзгачи, протоколи, „Неостигмин“) и STAGES.synapse (STG_NMJ) остават.
   Тук: window.__M.synapse (за spec-test и за числата в картата „Пресети“, урока и теста), карта „Пресети“ върху стария изглед
   (вика window.__synApply с ключовете, които старата сцена познава: Ca, Mg, Rn, curare, botox, neo, proto), урок, тест, речник, EN.
   Вграденият модел на сцената няма cav и улеснение: Ламберт–Итън се показва в сцената приближено (нисък Ca²⁺),
   а точните числа в картата идват от window.__M.synapse.
   Единици: ms, mV, mmol/L, µmol/L, кванти (1 квант ≈ 10 000 молекули ACh), %. */
(function () {
"use strict";
const ID = "synapse";
// ====================== МОДЕЛ (без DOM; model-ref.js буквално) ======================
  var C = {
    KCa: 2.5, KMg: 1.2,        // mmol/L: насищане на Ca2+ входа и конкуренция от Mg2+
    Npool: 625, p0: 0.2, pmax: 0.5, // готови везикули; вероятност за сливане при норма → 125 кванта
    tauRec: 800,               // ms: попълване на готовия запас
    aF: 0.2, tauF: 80, kMob: 10, // улеснение (остатъчен Ca2+) и Ca2+-зависима мобилизация
    delay: 0.5, relDur: 1,     // ms: синаптично закъснение и продължителност на освобождаването
    kAChE: 1.2, kDiff: 0.15,   // 1/ms: хидролиза от AChE и дифузия извън цепката
    KA: 45,                    // кванти: ACh за половин отваряне (2 ACh на рецептор → степен 2)
    G: 8, Erev: 0, Vrest: -90, tauM: 1.5, // относителна проводимост, mV, mV, ms
    thr: -55, refr: 5,         // mV праг на мускулния АП; ms рефрактерност
    Ca0: 1.2, Mg0: 0.9, CaRest: 0.1, CaPeak: 50 // mmol/L; µmol/L в нанодомена
  };
  var PROTO = { single: [1, 0], tof: [4, 500], rep3: [10, 1000 / 3], tet: [25, 20] };
  function gCa(Ca, Mg) { return Ca / (1 + Ca / C.KCa + Mg / C.KMg); }
  function xCa(p) { return (p.cav / 100) * gCa(p.Ca, p.Mg) / gCa(C.Ca0, C.Mg0); }
  function pRel(p, F) { var y = Math.pow(xCa(p) * (1 + F), 4); return C.pmax * y / (y + C.pmax / C.p0 - 1); }
  function kE(p) { return C.kAChE * (p.neo ? 0.1 : 1) + C.kDiff; }
  function KA(p) { return C.KA * (1 + 6 * 0.8 * p.curare / 100); }
  function openF(A, p) { var K = KA(p); return (p.Rn / 100) * A * A / (A * A + K * K); }
  // връх на EPP (mV над покоя) при m кванта, без мускулен АП
  function eppPeak(m, p) {
    var A = 0, V = C.Vrest, pk = V, dt = 0.02, k = kE(p), e = Math.exp(-k * dt);
    for (var i = 0; i < 600; i++) {
      var r = i * dt < C.relDur ? m / C.relDur : 0;
      A = A * e + r * (1 - e) / k;
      var g = C.G * openF(A, p), Vinf = (C.Vrest + g * C.Erev) / (1 + g);
      V = Vinf + (V - Vinf) * Math.exp(-dt * (1 + g) / C.tauM);
      if (V > pk) pk = V;
    }
    return pk - C.Vrest;
  }
  var memo = {};
  function mThr(p) { // най-малкият брой кванти, който стига прага
    var key = [p.Rn, p.curare, p.neo ? 1 : 0].join("|");
    if (memo[key] != null) return memo[key];
    var need = C.thr - C.Vrest, lo = 0, hi = 4000;
    if (eppPeak(hi, p) < need) return (memo[key] = Infinity);
    for (var i = 0; i < 16; i++) { var mid = (lo + hi) / 2; if (eppPeak(mid, p) >= need) hi = mid; else lo = mid; }
    return (memo[key] = hi);
  }
  function m1(p) { return C.Npool * pRel(p, 0) * (1 - p.botox / 100); }
  var M = {
    C: C,
    params0: function () { return { Ca: 1.2, Mg: 0.9, Rn: 100, curare: 0, botox: 0, neo: 0, cav: 100, proto: "single" }; },
    init: function (p) {
      return { t: 0, Vep: C.Vrest, ACh_cleft: 0, R: 1, F: 0, Ca_i: C.CaRest, fusion: 0, nQ: 0,
        k: 0, tStim: -99, tAP: -99, armed: 1, nAP: 0, pk: 0, EPP: 0, EPP1: 0, EPPn: 0, apK: 0, ap1: 0, apN: 0 };
    },
    step: function (s, p, dt) {
      var n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n, pr = PROTO[p.proto] || PROTO.single;
      var k = kE(p), e = Math.exp(-k * h), tauRec = C.tauRec * (1 + 3 * 0.8 * p.curare / 100);
      for (var i = 0; i < n; i++) {
        if (s.k < pr[0] && s.t >= 2 + s.k * pr[1]) { // стимул: АП в терминала
          if (s.k > 0) { s.EPPn = s.pk; s.apN = s.apK; }
          if (s.k === 1) { s.EPP1 = s.pk; s.ap1 = s.apK; }
          var q = C.Npool * s.R * pRel(p, s.F) * (1 - p.botox / 100);
          s.R -= q / C.Npool; s.nQ = q; s.tStim = s.t; s.k++; s.pk = 0; s.apK = 0;
          s.Ca_i = C.CaRest + C.CaPeak * xCa(p) * (1 + s.F); s.F += C.aF * xCa(p);
        }
        var x = s.t - s.tStim - C.delay;
        s.fusion = x >= 0 && x < C.relDur ? s.nQ / C.relDur : 0;
        s.ACh_cleft = s.ACh_cleft * e + s.fusion * (1 - e) / k;
        s.R += (1 - s.R) * (1 - Math.exp(-h * (1 + C.kMob * s.F) / tauRec));
        s.F *= Math.exp(-h / C.tauF);
        s.Ca_i = C.CaRest + (s.Ca_i - C.CaRest) * Math.exp(-h / 0.5);
        var g = C.G * openF(s.ACh_cleft, p), Vinf = (C.Vrest + g * C.Erev) / (1 + g);
        s.Vep = Vinf + (s.Vep - Vinf) * Math.exp(-h * (1 + g) / C.tauM);
        if (s.Vep < -60) s.armed = 1;
        if (s.Vep > C.thr && s.armed && s.t - s.tAP > C.refr) { s.tAP = s.t; s.armed = 0; s.nAP++; s.apK = 1; }
        if (s.Vep - C.Vrest > s.pk) s.pk = s.Vep - C.Vrest;
        s.EPP = s.pk;
        s.t += h;
      }
      return s;
    },
    derived: function (s, p) {
      var x = s.t - s.tStim, y = s.t - s.tAP, Vm = s.Vep, pr = PROTO[p.proto] || PROTO.single;
      var Vt = -80; if (x >= 0 && x < 3) Vt = -80 + 110 * (x < 0.3 ? x / 0.3 : Math.exp(-(x - 0.3) / 0.4));
      if (y >= 0 && y < 4) Vm = s.Vep + (30 - s.Vep) * (y < 0.5 ? y / 0.5 : Math.exp(-(y - 0.5) / 0.9));
      var first = s.k > 1 ? s.EPP1 : s.pk, last = s.k > 1 ? (s.k >= pr[0] ? s.pk : s.EPPn) : s.pk;
      var mt = mThr(p), m = m1(p);
      return {
        Vm_term: Vt, Vm: Vm, nAChR_open: 100 * openF(s.ACh_cleft, p), AChE: p.neo ? 10 : 100,
        m: m, mThr: isFinite(mt) ? mt : 9999, SF: isFinite(mt) ? m / mt : 0,
        EPPfirst: first, EPPlast: last, ratio: first > 0.01 ? 100 * last / first : 100,
        nStim: s.k, block: s.k > 0 ? 100 * (1 - s.nAP / s.k) : 0, thr: C.thr
      };
    }
  };
(window.__M = window.__M || {})[ID] = M;
if (typeof document === "undefined" || typeof zRegister !== "function") return;   // Node: само моделът

// ====================== БРАУЗЪР ======================
const T_=x=>(window.T?window.T(x):x),EN=(window.__EN=window.__EN||{}),L=(bg,en)=>{if(en)EN[bg]=en;return bg};
const S=((window.__S=window.__S||{})[ID]={p:M.params0(),s:null,pre:"norm"});
const OLDV=(typeof VIEWS!=="undefined"&&VIEWS[ID])||(typeof viewSynapse==="function"?viewSynapse:null);
/*GEN:BEGIN*/
const tests=[
 {q:L("Колко везикули с ACh се сливат при един нервен импулс в крайната пластинка (Guyton)?","How many ACh vesicles fuse per nerve impulse at the end plate (Guyton)?"),
  opts:["1",L("около 10","about 10"),L("около 125","about 125"),L("около 10 000","about 10,000")],a:2,lvl:"R",stg:4,
  why:[L("Една везикула се слива спонтанно и дава само миниатюрен потенциал от около 0,5 mV.","A single vesicle fuses spontaneously and gives only a miniature potential of about 0.5 mV."),
   L("Десет кванта дават EPP далеч под прага, както при тежък ботулизъм.","Ten quanta give an EPP far below threshold, as in severe botulism."),
   L("Около 125 кванта на импулс дават EPP няколко пъти над прага.","About 125 quanta per impulse give an EPP several times above threshold."),
   L("Десет хиляди е приблизителният брой молекули ACh в една везикула, не броят на везикулите.","Ten thousand is the approximate number of ACh molecules in one vesicle, not the number of vesicles.")],
  expl:L("В модела 125 кванта дават EPP 73 mV, а за прага стигат около 40 (Guyton гл. 7).","In the model 125 quanta give an EPP of 73 mV, while about 40 are enough to reach threshold (Guyton ch. 7).")},
 {q:L("Рецепторът за ACh в моторната крайна пластинка е:","The ACh receptor of the motor end plate is:"),
  opts:[L("никотинов катионен канал, отварян от ACh","a nicotinic ligand-gated cation channel"),L("мускаринов рецептор, свързан с G-белтък и вторичен посредник","a muscarinic receptor coupled to a G protein and second messenger"),L("волтаж-зависим Na⁺ канал","a voltage-gated Na⁺ channel"),L("тирозинкиназен рецептор","a tyrosine kinase receptor")],a:0,lvl:"R",stg:5,
  why:[L("Пентамерът α₂βδε е канал за Na⁺ и K⁺, който се отваря, когато свърже две молекули ACh.","The α₂βδε pentamer is a channel for Na⁺ and K⁺ that opens when it binds two ACh molecules."),
   L("Мускариновите рецептори са в сърцето, гладките мускули и жлезите и действат бавно чрез G-белтъци.","Muscarinic receptors are found in the heart, smooth muscle and glands and act slowly through G proteins."),
   L("Волтаж-зависимите Na⁺ канали са около пластинката и провеждат АП, но не свързват ACh.","Voltage-gated Na⁺ channels surround the end plate and conduct the AP, but they do not bind ACh."),
   L("Тирозинкиназни са рецепторите за инсулин и растежни фактори, не за ACh.","Tyrosine kinase receptors serve insulin and growth factors, not ACh.")],
  expl:L("Каналът пропуска Na⁺ навътре и малко K⁺ навън; обратният му потенциал е около 0 mV (Guyton гл. 7; Boron гл. 8).","The channel passes Na⁺ inward and a little K⁺ outward; its reversal potential is about 0 mV (Guyton ch. 7; Boron ch. 8).")},
 {q:L("Малък спад на входа на Ca²⁺ в терминала намалява освобождаването на ACh многократно. Защо?","A small fall in Ca²⁺ entry into the terminal reduces ACh release many-fold. Why?"),
  opts:[L("Ca²⁺ носи основния деполяризиращ ток на пресинаптичния акционен потенциал","Ca²⁺ carries the main depolarizing current of the presynaptic action potential"),L("сливането иска няколко Ca²⁺ едновременно (≈4-та степен)","fusion needs several Ca²⁺ ions at once (≈4th power)"),L("Ca²⁺ активира ацетилхолинестеразата","Ca²⁺ activates acetylcholinesterase"),L("везикулите се пълнят с ACh чрез Ca²⁺ помпа","vesicles are loaded with ACh by a Ca²⁺ pump")],a:1,lvl:"U",stg:2,
  why:[L("Пресинаптичният АП се носи от Na⁺ и K⁺ и почти не се променя.","The presynaptic AP is carried by Na⁺ and K⁺ and hardly changes."),
   L("Щом трябват около четири Ca²⁺ едновременно, освобождаването расте с четвъртата степен на входа.","Because about four Ca²⁺ ions must bind together, release rises with the fourth power of entry."),
   L("AChE работи в цепката независимо от Ca²⁺ в терминала.","AChE works in the cleft independently of Ca²⁺ in the terminal."),
   L("ACh се внася във везикулите от VAChT срещу H⁺, не от Ca²⁺ помпа.","ACh is loaded into vesicles by VAChT in exchange for H⁺, not by a Ca²⁺ pump.")],
  expl:L("В модела 60 % работещи Cav2.1 оставят 25 от 125 кванта (Dodge & Rahamimoff 1967; Boron гл. 8).","In the model 60 % functional Cav2.1 leaves 25 of 125 quanta (Dodge & Rahamimoff 1967; Boron ch. 8).")},
 {q:L("Факторът на сигурност в нормална пластинка е около 3. Какво означава това?","The safety factor of a normal end plate is about 3. What does this mean?"),
  opts:[L("един нервен АП дава три мускулни АП","one nerve AP gives three muscle APs"),L("освобождава се ≈3 пъти повече ACh от нужното за прага","≈3 times more ACh is released than threshold requires"),L("EPP се провежда три пъти по-бързо от АП","the EPP is conducted three times faster than the AP"),L("нужни са три последователни нервни импулса за един мускулен АП","three successive nerve impulses are needed for a single muscle AP")],a:1,lvl:"U",stg:6,
  why:[L("Предаването е едно към едно, защото ACh се разгражда преди края на рефрактерния период.","Transmission is one-to-one because ACh is broken down before the refractory period ends."),
   L("Резервът позволява предаването да се запази, дори да отпадне голяма част от квантите или рецепторите.","The reserve keeps transmission going even if a large share of quanta or receptors is lost."),
   L("EPP е локален потенциал и изобщо не се провежда.","The EPP is a local potential and is not conducted at all."),
   L("В норма всеки единичен импулс стига прага без сумация.","Normally every single impulse reaches threshold without summation.")],
  expl:L("В модела m = 125, прагът иска 39,5 кванта, SF = 3,2. При 25 % рецептори SF пада на 1,19 (Guyton гл. 7).","In the model m = 125, threshold needs 39.5 quanta, SF = 3.2. With 25 % of receptors SF falls to 1.19 (Guyton ch. 7).")},
 {q:L("По какво потенциалът на крайната пластинка (EPP) се различава от мускулния АП?","How does the end-plate potential (EPP) differ from the muscle AP?"),
  opts:[L("степенен е: расте с количеството ACh","it is graded: it grows with the amount of ACh"),L("подчинява се на закона „всичко или нищо“","it obeys the all-or-none law for every stimulus"),L("провежда се без затихване по влакното","it is conducted along the fibre without decrement"),L("дължи се на волтаж-зависими Na⁺ канали","it is produced by voltage-gated Na⁺ channels")],a:0,lvl:"U",stg:6,
  why:[L("Амплитудата му следва броя отворени nAChR, затова при кураре е по-малък, а не изчезва изведнъж.","Its amplitude follows the number of open nAChRs, so with curare it gets smaller rather than vanishing at once."),
   L("„Всичко или нищо“ важи за АП, който възниква едва когато EPP мине прага.","All-or-none applies to the AP, which arises only once the EPP crosses threshold."),
   L("Без затихване се провежда само АП, който се възобновява от Na⁺ каналите.","Only the AP is conducted without decrement, because Na⁺ channels regenerate it."),
   L("EPP идва от лиганд-зависимите nAChR; волтаж-зависимите канали дават АП.","The EPP comes from ligand-gated nAChRs; voltage-gated channels produce the AP.")],
  expl:L("В модела EPP е 73 mV в норма, 39 mV при 25 % рецептори и 18 mV при ботулизъм; АП винаги стига +30 mV (Guyton гл. 7).","In the model the EPP is 73 mV normally, 39 mV with 25 % of receptors and 18 mV in botulism; the AP always reaches +30 mV (Guyton ch. 7).")},
 {q:L("Защо един нервен АП дава точно един мускулен АП, а не серия?","Why does one nerve AP give exactly one muscle AP rather than a burst?"),
  opts:[L("nAChR се инактивират за 1 ms","nAChRs inactivate within 1 ms"),L("везикулите свършват след един импулс","the vesicles run out after one impulse"),L("Ca²⁺ каналите остават затворени за секунди","the Ca²⁺ channels stay closed for seconds"),L("AChE разгражда ACh за 1–2 ms","AChE breaks down ACh within 1–2 ms")],a:3,lvl:"U",stg:7,
  why:[L("Десенситизацията на nAChR отнема стотици милисекунди и изисква задържан ACh.","Desensitization of nAChRs takes hundreds of milliseconds and requires persisting ACh."),
   L("В окончанието има около 300 000 везикули, а един импулс харчи около 125.","The terminal holds about 300,000 vesicles and one impulse uses about 125."),
   L("Cav2.1 се възстановяват за милисекунди и следват честоти над 50 Hz.","Cav2.1 channels recover within milliseconds and follow rates above 50 Hz."),
   L("ACh изчезва от цепката за 1–2 ms, а мускулната мембрана е рефрактерна около 5 ms, затова втори АП не възниква.","ACh leaves the cleft within 1–2 ms, while the muscle membrane is refractory for about 5 ms, so no second AP arises.")],
  expl:L("В модела ACh се разпада с константа 1,35 ms⁻¹; при неостигмин тя пада на 0,27 ms⁻¹ и EPP се удължава (Guyton гл. 7).","In the model ACh decays with a rate of 1.35 ms⁻¹; with neostigmine it falls to 0.27 ms⁻¹ and the EPP is prolonged (Guyton ch. 7).")},
 {q:L("Даваш неостигмин на здрав синапс. Какво се променя?","You give neostigmine to a healthy junction. What changes?"),
  opts:[L("освобождават се повече кванти на импулс","more quanta are released per impulse"),L("отварят се повече Cav2.1 канали","more Cav2.1 channels open"),L("прагът на мускулния АП се понижава","the threshold of the muscle AP falls"),L("EPP става по-голям и по-дълъг","the EPP becomes larger and longer")],a:3,lvl:"U",stg:7,
  why:[L("Броят на квантите зависи от Ca²⁺ в терминала, а неостигминът действа в цепката.","The number of quanta depends on Ca²⁺ in the terminal, whereas neostigmine acts in the cleft."),
   L("Неостигминът не се свързва с пресинаптичните Ca²⁺ канали.","Neostigmine does not bind presynaptic Ca²⁺ channels."),
   L("Прагът се определя от Na⁺ каналите на мускулната мембрана и не се мени.","Threshold is set by the Na⁺ channels of the muscle membrane and does not change."),
   L("При потисната AChE всяка молекула ACh живее по-дълго и отваря повече рецептори.","With AChE inhibited each ACh molecule lives longer and opens more receptors.")],
  expl:L("В модела квантите остават 125, EPP расте от 73 на 78 mV, а SF от 3,2 на 6,0 (Guyton гл. 7).","In the model quanta stay at 125, the EPP rises from 73 to 78 mV and SF from 3.2 to 6.0 (Guyton ch. 7).")},
 {q:L("Жена на 32 г. има птоза и двойно виждане, по-тежки вечер. При стимулация с 3 Hz четвъртият отговор е с 20 % по-нисък от първия. Защо отговорът спада?","A 32-year-old woman has ptosis and diplopia that worsen in the evening. On 3 Hz stimulation the fourth response is 20 % lower than the first. Why does the response fall?"),
  opts:[L("обичайният спад на квантите сваля EPP под прага","the usual rundown of quanta drops the EPP below threshold"),L("Cav2.1 са блокирани и Ca²⁺ не влиза в терминала при стимул","Cav2.1 channels are blocked and Ca²⁺ cannot enter the terminal"),L("AChE е свръхактивна","AChE is overactive"),L("миелинът на моторния аксон е увреден","the myelin of the motor axon is damaged")],a:0,lvl:"A",stg:6,
  why:[L("При миастения факторът на сигурност е близо до 1, затова обичайните −20 % кванти в серия вече прекъсват предаването.","In myasthenia the safety factor is close to 1, so the usual 20 % fall in quanta during a train already interrupts transmission."),
   L("Блок на Cav2.1 е Ламберт–Итън: там първият отговор е много нисък и расте при бърза стимулация.","Cav2.1 block is Lambert–Eaton: there the first response is very low and grows with rapid stimulation."),
   L("Активността на AChE е нормална; дефектът е в броя на рецепторите.","AChE activity is normal; the defect is in receptor number."),
   L("Демиелинизацията забавя провеждането по нерва, но не дава декремент в синапса.","Demyelination slows conduction along the nerve but does not cause a decrement at the junction.")],
  expl:L("Пресет „Миастения гравис“: SF 1,19; EPP 39 → 34 mV; само 3 от 10 стимула дават АП. В норма същият спад е безвреден (Guyton гл. 7).","Preset 'Myasthenia gravis': SF 1.19; EPP 39 → 34 mV; only 3 of 10 stimuli give an AP. Normally the same rundown is harmless (Guyton ch. 7).")},
 {q:L("При същата пациентка торбичка с лед върху клепача за 2 минути намалява птозата, а неостигминът я премахва за часове. Общият механизъм е:","In the same patient an ice pack on the eyelid for 2 minutes reduces the ptosis, and neostigmine removes it for hours. The shared mechanism is:"),
  opts:[L("повече кванти на импулс","more quanta per impulse"),L("нови рецептори се вграждат в мембраната","new receptors are inserted into the membrane"),L("по-слаба AChE: ACh действа по-дълго","weaker AChE: ACh acts for longer"),L("пряка деполяризация на мускула","direct depolarization of the muscle")],a:2,lvl:"A",stg:7,
  why:[L("Нито студът, нито неостигминът увеличават входа на Ca²⁺ и броя на квантите.","Neither cold nor neostigmine increases Ca²⁺ entry or the number of quanta."),
   L("Синтезът на нови рецептори отнема дни, а ефектът е за минути.","Synthesis of new receptors takes days, whereas the effect appears within minutes."),
   L("Охлаждането забавя ензима, а неостигминът го инхибира, така че EPP отново минава прага.","Cooling slows the enzyme and neostigmine inhibits it, so the EPP crosses threshold again."),
   L("Пряко деполяризира сукцинилхолинът, а той дава блок, не подобрение.","Succinylcholine depolarizes directly, and it causes block rather than improvement.")],
  expl:L("Пресет „Миастения + неостигмин“: SF от 1,19 на 2,5 и 10 от 10 АП. Механизмът на теста с лед е приет в клиниката, но не е от Guyton.","Preset 'Myasthenia + neostigmine': SF from 1.19 to 2.5 and 10 of 10 APs. The ice-test mechanism is clinically accepted but is not from Guyton.")},
 {q:L("Мъж на 60 г., пушач с дребноклетъчен рак на белия дроб, има слабост в бедрата, която намалява след кратко усилие. При 50 Hz отговорът расте над 2 пъти. Обяснението е:","A 60-year-old smoker with small-cell lung cancer has thigh weakness that lessens after brief effort. At 50 Hz the response more than doubles. The explanation is:"),
  opts:[L("антитела срещу nAChR","antibodies against nAChR"),L("токсин, който разцепва SNARE и трайно спира освобождаването","a toxin that cleaves SNAREs and permanently stops release"),L("липса на AChE","absence of AChE"),L("антитела срещу Cav2.1; остатъчният Ca²⁺ се натрупва","antibodies against Cav2.1; residual Ca²⁺ builds up")],a:3,lvl:"A",stg:2,
  why:[L("Антитела срещу nAChR дават миастения с декремент, не с нарастване.","Antibodies against nAChR cause myasthenia with a decrement, not an increase."),
   L("Ботулизмът също е пресинаптичен, но започва остро с очни и булбарни симптоми, без тумор.","Botulism is also presynaptic, but it starts acutely with ocular and bulbar signs and without a tumour."),
   L("Липса на AChE би удължила EPP и би дала спазъм или деполяризиращ блок.","Absence of AChE would prolong the EPP and cause spasm or depolarizing block."),
   L("По-малко канали дават малко кванти; при 50 Hz Ca²⁺ не успява да се изнесе и освобождаването расте.","Fewer channels give few quanta; at 50 Hz Ca²⁺ cannot be cleared in time and release grows.")],
  expl:L("Пресет „Ламберт–Итън“: 25 кванта, първи EPP 18 mV, при 50 Hz до 40 mV (225 %) и АП се появяват (Boron гл. 8; Guyton гл. 7).","Preset 'Lambert–Eaton': 25 quanta, first EPP 18 mV, up to 40 mV at 50 Hz (225 %) and APs appear (Boron ch. 8; Guyton ch. 7).")},
 {q:L("Мъж яде домашна консерва; след 18 часа е с двойно виждане, широки зеници, сухота в устата и слабост, слизаща надолу. Сетивността е запазена. Къде е блокът?","A man eats home-canned food; 18 hours later he has diplopia, dilated pupils, dry mouth and descending weakness. Sensation is intact. Where is the block?"),
  opts:[L("в никотиновите рецептори на мускула","at the nicotinic receptors of muscle"),L("в освобождаването на ACh (SNARE)","in ACh release (SNAREs)"),L("в провеждането по аксона","in conduction along the axon"),L("в рианодиновия рецептор","at the ryanodine receptor")],a:1,lvl:"A",stg:3,
  why:[L("Блок на nAChR не би дал широки зеници и сухота, защото там рецепторите са мускаринови.","Block of nAChR would not cause dilated pupils and dryness, because those receptors are muscarinic."),
   L("Токсинът разцепва SNARE във всички холинергични окончания, затова страдат и мускулите, и автономните функции.","The toxin cleaves SNAREs in all cholinergic terminals, so both muscles and autonomic functions suffer."),
   L("При увреден аксон щеше да има и сетивни нарушения.","With a damaged axon there would also be sensory deficits."),
   L("Рианодиновият рецептор е след мускулния АП и не засяга зениците.","The ryanodine receptor lies downstream of the muscle AP and does not affect the pupils.")],
  expl:L("Пресет „Ботулизъм“: 25 кванта, EPP 18 mV, без АП; рецепторите са здрави (Guyton гл. 7; Boron гл. 8).","Preset 'Botulism': 25 quanta, EPP 18 mV, no AP; the receptors are intact (Guyton ch. 7; Boron ch. 8).")},
 {q:L("След операция под релаксант анестезиологът дава неостигмин. При пациент А блокът отминава, при пациент Б се задълбочава. Какво е получил Б?","After surgery under a relaxant the anaesthetist gives neostigmine. In patient A the block wears off, in patient B it deepens. What did B receive?"),
  opts:[L("кураре (конкурентен, недеполяризиращ)","curare (competitive, non-depolarizing)"),L("ботулинов токсин","botulinum toxin"),L("сукцинилхолин (деполяризиращ)","succinylcholine (depolarizing)"),L("магнезиев сулфат","magnesium sulphate")],a:2,lvl:"A",stg:5,
  why:[L("Конкурентният блок се преодолява от повече ACh, както при пациент А.","Competitive block is overcome by more ACh, as in patient A."),
   L("Ботулиновият токсин не се ползва за релаксация и действа с дни.","Botulinum toxin is not used for relaxation and acts over days."),
   L("Сукцинилхолинът държи пластинката деполяризирана и Na⁺ каналите инактивирани; още ACh само засилва това.","Succinylcholine keeps the end plate depolarized and Na⁺ channels inactivated; more ACh only adds to this."),
   L("Блокът от Mg²⁺ е пресинаптичен и се облекчава частично от неостигмин и Ca²⁺.","Mg²⁺ block is presynaptic and is partly relieved by neostigmine and Ca²⁺.")],
  expl:L("В модела кураре 60 % дава SF 0,82 и 0 от 4 АП при TOF; с неостигмин SF е 1,56 и 4 от 4. Сукцинилхолинът не е в модела (Guyton гл. 7; Boron гл. 8).","In the model curare 60 % gives SF 0.82 and 0 of 4 APs on TOF; with neostigmine SF is 1.56 and 4 of 4. Succinylcholine is not in the model (Guyton ch. 7; Boron ch. 8).")},
];
const EXP=[
 {q:L("Свали [Ca²⁺] от 1,2 на 0,5 mmol/L. Какво става с EPP?","Lower [Ca²⁺] from 1.2 to 0.5 mmol/L. What happens to the EPP?"),
  opts:[L("Пада наполовина","It halves"),L("Пада от 73 на около 4 mV: квантите са 10 вместо 125","It falls from 73 to about 4 mV: 10 quanta instead of 125"),L("Не се променя","It does not change")],a:1,set:{"Ca": 0.5},
  expl:L("Освобождаването следва четвъртата степен на входа на Ca²⁺, затова спадът е над 10 пъти и мускулен АП няма.","Release follows the fourth power of Ca²⁺ entry, so the fall is more than 10-fold and there is no muscle AP.")},
 {q:L("Миастения (25 % рецептори), серия 3 Hz × 10. Колко стимула дават мускулен АП?","Myasthenia (25 % of receptors), 3 Hz × 10 train. How many stimuli give a muscle AP?"),
  opts:[L("Всичките 10","All 10"),L("Само първите 3: после EPP пада под прага","Only the first 3: then the EPP falls below threshold"),L("Нито един","None")],a:1,set:{"Rn": 25, "proto": "rep3"},
  expl:L("Факторът на сигурност е 1,19. Квантите спадат с около 20 % в серията, EPP слиза от 39 на 34 mV и минава под нужните 35 mV — декремент.","The safety factor is 1.19. Quanta fall by about 20 % during the train, the EPP drops from 39 to 34 mV and goes below the required 35 mV — a decrement.")},
 {q:L("Същата миастения, но с неостигмин. Какво показва серията 3 Hz?","The same myasthenia, but with neostigmine. What does the 3 Hz train show?"),
  opts:[L("Пак само 3 АП","Still only 3 APs"),L("10 от 10 АП: факторът на сигурност е 2,5","10 of 10 APs: the safety factor is 2.5"),L("Продължителна деполяризация без АП","Sustained depolarization without APs")],a:1,set:{"Rn": 25, "neo": 1, "proto": "rep3"},
  expl:L("AChE е потисната, ACh стига връх 109 вместо 67 кванта и EPP е 53 mV. Рецепторите не са повече, но всеки е отворен по-дълго.","AChE is inhibited, ACh peaks at 109 instead of 67 quanta and the EPP is 53 mV. There are no more receptors, but each stays open longer.")},
 {q:L("Кураре 60 %, TOF (4 стимула × 2 Hz). Какво се вижда?","Curare 60 %, TOF (4 stimuli × 2 Hz). What do you see?"),
  opts:[L("4 АП с еднакъв EPP","4 APs with equal EPPs"),L("Няма АП; EPP затихва от 27 на 16 mV","No APs; the EPP fades from 27 to 16 mV"),L("EPP расте от стимул на стимул","The EPP grows from stimulus to stimulus")],a:1,set:{"curare": 60, "proto": "tof"},
  expl:L("Кураре измества ACh от рецепторите (SF 0,82) и забавя мобилизацията на везикулите, затова четвъртият EPP е 61 % от първия (TOF затихване).","Curare displaces ACh from the receptors (SF 0.82) and slows vesicle mobilization, so the fourth EPP is 61 % of the first (TOF fade).")},
 {q:L("Ботулинов токсин 80 %, тетанус 50 Hz. Какво става с EPP по време на серията?","Botulinum toxin 80 %, 50 Hz tetanus. What happens to the EPP during the train?"),
  opts:[L("Спада, както при миастения","It falls, as in myasthenia"),L("Расте от 18 до около 35 mV и част от стимулите дават АП","It grows from 18 to about 35 mV and some stimuli give APs"),L("Остава 18 mV","It stays at 18 mV")],a:1,set:{"botox": 80, "proto": "tet"},
  expl:L("При пресинаптичен дефект остатъчният Ca²⁺ улеснява освобождаването: инкремент ≈195 %, 7 от 25 АП. Същото, по-силно, е при Ламберт–Итън.","With a presynaptic defect residual Ca²⁺ facilitates release: increment ≈195 %, 7 of 25 APs. The same, more strongly, happens in Lambert–Eaton.")},
];
const gl=[
 {t:L("Квант","Quantum"),re:"квант(а|и|ът|ите|ов[а-я]*)?",d:L("Съдържанието на една везикула, около 10 000 молекули ACh. Един нервен импулс освобождава около 125 кванта.","The content of one vesicle, about 10,000 ACh molecules. One nerve impulse releases about 125 quanta.")},
 {t:L("Потенциал на крайната пластинка (EPP)","End-plate potential (EPP)"),re:"потенциал[а-я]* на крайната пластинка|EPP",d:L("Локална степенна деполяризация от отворените nAChR, в норма 50–75 mV. Не се провежда; ако мине прага, пуска мускулен АП.","A local graded depolarization from open nAChRs, normally 50–75 mV. It is not conducted; if it crosses threshold it triggers a muscle AP.")},
 {t:L("Фактор на сигурност","Safety factor"),re:"фактор[а-я]* на сигурност",d:L("Колко пъти освободеният ACh надхвърля нужното за прага. В норма около 3; при миастения е близо до 1.","How many times the released ACh exceeds what is needed to reach threshold. Normally about 3; in myasthenia it is close to 1.")},
 {t:L("Никотинов рецептор (nAChR)","Nicotinic receptor (nAChR)"),re:"никотинов[а-я]* (ACh )?рецептор[а-я]*|nAChR",d:L("Пентамерен катионен канал (α₂βδε), който се отваря при свързване на две молекули ACh и пропуска Na⁺ и K⁺.","A pentameric cation channel (α₂βδε) that opens when two ACh molecules bind and passes Na⁺ and K⁺.")},
 {t:L("Ацетилхолинестераза (AChE)","Acetylcholinesterase (AChE)"),re:"ацетилхолинестераз[а-я]*|AChE",d:L("Ензим в базалната ламина на цепката, който разгражда ACh до ацетат и холин за 1–2 ms.","An enzyme in the basal lamina of the cleft that breaks ACh down to acetate and choline within 1–2 ms.")},
 {t:L("SNARE комплекс","SNARE complex"),re:"SNARE|синаптотагмин[а-я]*",d:L("Синаптобревин, синтаксин и SNAP-25 се навиват в сноп и придърпват везикулата; синаптотагминът свързва Ca²⁺ и пуска сливането. Ботулиновият токсин разцепва SNARE.","Synaptobrevin, syntaxin and SNAP-25 coil into a bundle and pull the vesicle in; synaptotagmin binds Ca²⁺ and triggers fusion. Botulinum toxin cleaves SNAREs.")},
 {t:L("Декремент","Decrement"),re:"декремент[а-я]*",d:L("Спад на мускулния отговор при серия от 2–3 Hz. Типичен е за миастения гравис.","A fall of the muscle response during a 2–3 Hz train. It is typical of myasthenia gravis.")},
 {t:L("Инкремент (улеснение)","Increment (facilitation)"),re:"инкремент[а-я]*|улеснени[а-я]*",d:L("Нарастване на отговора при бърза стимулация (20–50 Hz) или след кратко усилие, защото остатъчният Ca²⁺ се натрупва. Типично е за Ламберт–Итън.","Growth of the response during rapid stimulation (20–50 Hz) or after brief effort, because residual Ca²⁺ accumulates. It is typical of Lambert–Eaton.")},
 {t:L("Миастения гравис","Myasthenia gravis"),re:"миастени[а-я]*( гравис)?",d:L("Автоимунна болест с антитела срещу nAChR. Слабостта се засилва при усилие и вечер; подобрява се от инхибитори на AChE.","An autoimmune disease with antibodies against nAChR. Weakness worsens with effort and in the evening; AChE inhibitors improve it.")},
 {t:L("Синдром на Ламберт–Итън","Lambert–Eaton syndrome"),re:"Ламб[еъ]рт.Ит[ъо]н",d:L("Антитела срещу пресинаптичните Cav2.1 канали, често при дребноклетъчен рак на белия дроб. Освобождават се малко кванти.","Antibodies against presynaptic Cav2.1 channels, often with small-cell lung cancer. Few quanta are released.")},
 {t:L("Кураре и сукцинилхолин","Curare and succinylcholine"),re:"курар[а-я]*|тубокурарин[а-я]*|сукцинилхолин[а-я]*",d:L("Кураре заема местата за ACh, без да отваря канала (недеполяризиращ блок, обратим с неостигмин). Сукцинилхолинът държи пластинката деполяризирана (деполяризиращ блок).","Curare occupies the ACh sites without opening the channel (non-depolarizing block, reversed by neostigmine). Succinylcholine keeps the end plate depolarized (depolarizing block).")},
];
/*GEN:END*/

// ---------- ПРЕСЕТИ (spec.presets) ----------
// set = точните параметри на модела (числата в картата); old = какво разбира старата сцена (без cav)
const PRE=[
 {key:"norm",label:L("Норма","Normal"),set:{},old:{},
  info:L("125 кванта, EPP 73 mV, фактор на сигурност 3,2: всеки нервен АП дава мускулен АП.","125 quanta, EPP 73 mV, safety factor 3.2: every nerve AP gives a muscle AP.")},
 {key:"mg",label:L("Миастения гравис","Myasthenia gravis"),set:{Rn:25,proto:"rep3"},old:{Rn:25,proto:"rep3"},
  info:L("Останали 25 % рецептори, фактор 1,19. При 3 Hz EPP пада от 39 на 34 mV и само 3 от 10 стимула дават АП (декремент).","25 % of the receptors remain, safety factor 1.19. At 3 Hz the EPP falls from 39 to 34 mV and only 3 of 10 stimuli give an AP (decrement).")},
 {key:"mgneo",label:L("Миастения + неостигмин","Myasthenia + neostigmine"),set:{Rn:25,neo:1,proto:"rep3"},old:{Rn:25,neo:1,proto:"rep3"},
  info:L("AChE е потисната: ACh остава по-дълго, факторът се връща на 2,5 и всичките 10 стимула дават АП.","AChE is inhibited: ACh stays longer, the safety factor returns to 2.5 and all 10 stimuli give an AP.")},
 {key:"lems",label:L("Ламберт–Итън","Lambert–Eaton"),set:{cav:60,proto:"tet"},old:{Ca:0.7,proto:"tet"},approx:1,
  info:L("60 % работещи Cav2.1: само 25 кванта, първият EPP е 18 mV (под прага). При 50 Hz остатъчният Ca²⁺ вдига EPP до 40 mV (инкремент 225 %).","60 % working Cav2.1: only 25 quanta, the first EPP is 18 mV (below threshold). At 50 Hz residual Ca²⁺ raises the EPP to 40 mV (increment 225 %).")},
 {key:"bot",label:L("Ботулизъм","Botulism"),set:{botox:80},old:{botox:80},
  info:L("80 % от освобождаването е блокирано: 25 кванта, EPP 18 mV, няма мускулен АП. Рецепторите са здрави.","80 % of release is blocked: 25 quanta, EPP 18 mV, no muscle AP. The receptors are intact.")}
];
const APPROX=L("В 3D сцената това състояние е показано приближено — с намален вход на Ca²⁺ ([Ca²⁺] 0,7 mmol/L): вграденият ѝ модел няма брой Cav2.1 и улеснение, затова инкрементът не се вижда там. Числата тук, в урока и в теста са от пълния модел.","In the 3D scene this state is shown approximately — as reduced Ca²⁺ entry ([Ca²⁺] 0.7 mmol/L): its built-in model has no Cav2.1 count and no facilitation, so the increment is not visible there. The numbers here, in the lesson and in the test come from the full model.");
const RUNT={single:60,tof:1600,rep3:3100,tet:540};   // ms, както в spec.cases
const f=(x,d)=>typeof fmt==="function"?fmt(x,d):Number(x).toFixed(d).replace(".",",");
// пълният модел за даден пресет → редове за статистиките
function runModel(set){
  const p=Object.assign(M.params0(),set||{}),s=M.init(p),T=RUNT[p.proto]||60;
  for(let t=0;t<T;t+=0.5)M.step(s,p,0.5);
  return Object.assign({p},M.derived(s,p),{nAP:s.nAP});
}
function statsHTML(d){
  const mV=T_(L("mV","mV")),row=(k,v)=>`<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  return row(T_(L("Кванти на първия стимул","Quanta, first stimulus")),f(d.m,0))+
    row(T_(L("Нужни за прага","Needed for threshold")),d.mThr>=9999?"—":f(d.mThr,0)+" "+T_(L("кванта","quanta")))+
    row(T_(L("Фактор на сигурност","Safety factor")),f(d.SF,2)+" ×")+
    row(T_(L("EPP: първи → последен","EPP: first → last")),f(d.EPPfirst,0)+" → "+f(d.EPPlast,0)+" "+mV)+
    row(T_(L("Последен / първи EPP","Last / first EPP")),f(d.ratio,0)+" %")+
    row(T_(L("Мускулни АП / стимули","Muscle APs / stimuli")),d.nAP+" / "+d.nStim)+
    row(T_(L("Активност на AChE","AChE activity")),f(d.AChE,0)+" %");
}

// ---------- ИЗГЛЕД: старият viewSynapse + карта „Пресети“ ----------
function view(main){
  S.p=M.params0();S.s=null;S.pre="norm";
  if(!OLDV)return;
  OLDV(main);
  const ctl=main.querySelector("#ctl"),ap=window.__synApply;
  if(!ctl||typeof ap!=="function")return;
  const card=document.createElement("div");card.className="card";
  card.innerHTML=`<h3 style="margin:0 0 8px">${T_(L("Пресети","Presets"))}</h3>
   <div class="btns" style="gap:8px;flex-wrap:wrap">${PRE.map(q=>`<button class="b" data-pre="${q.key}" style="min-height:44px">${T_(q.label)}</button>`).join("")}</div>
   <div class="note" id="synPre" style="margin-top:10px"></div>
   <div class="stats" id="synSt" style="margin-top:10px"></div>
   <p id="synSrc" style="margin:8px 0 0;font-size:14px;color:var(--muted)"></p>`;
  (ctl.parentNode&&ctl.parentNode.classList.contains("grid2")?ctl.parentNode:ctl).insertAdjacentElement("afterend",card);
  const note=card.querySelector("#synPre"),stEl=card.querySelector("#synSt"),src=card.querySelector("#synSrc");
  let busy=0;
  const mark=()=>{card.querySelectorAll("[data-pre]").forEach(b=>{const on=b.dataset.pre===S.pre;b.classList.toggle("primary",on);b.setAttribute("aria-pressed",on?"true":"false")});
    const q=PRE.find(x=>x.key===S.pre);
    if(!q){note.innerHTML=T_(L("Собствени настройки: стойностите са от плъзгачите и протокола по-горе. Избери пресет, за да видиш числата на пълния модел.","Custom settings: the values come from the sliders and the protocol above. Pick a preset to see the numbers of the full model."));
      stEl.innerHTML="";src.textContent="";return}
    note.innerHTML="<b>"+T_(q.label)+".</b> "+T_(q.info)+(q.approx?" "+T_(APPROX):"");
    let d=null;try{d=runModel(q.set);S.p=d.p}catch(e){console.error(e)}
    stEl.innerHTML=d?statsHTML(d):"";
    src.textContent=d?T_(L("Числата са от пълния модел на темата (с улеснение и брой Cav2.1) за избрания протокол.","The numbers come from the topic's full model (with facilitation and Cav2.1 count) for the chosen protocol.")):""};
  const go=q=>{S.pre=q.key;busy=1;try{ap(Object.assign({},q.old))}finally{busy=0}mark()};
  card.querySelectorAll("[data-pre]").forEach(b=>b.onclick=()=>go(PRE.find(x=>x.key===b.dataset.pre)));
  // ръчна промяна на плъзгач, протокол или „Неостигмин“ → вече не е пресет
  const custom=()=>{if(busy||S.pre==null)return;S.pre=null;S.p=M.params0();mark()};
  ctl.addEventListener("input",custom);
  const neo=main.querySelector("#neo"),proto=main.querySelector("#proto"),rst=main.querySelector("#rst");
  if(neo)neo.addEventListener("click",custom);
  if(proto)proto.addEventListener("change",custom);
  // „Нулирай“ връща пресета „Норма“
  if(rst){const o=rst.onclick;rst.onclick=function(e){S.pre="norm";busy=1;try{if(o)o.call(this,e)}finally{busy=0}mark()}}
  // експериментите задават плосък set (Ca, Mg, Rn, curare, botox, neo, proto) → направо в стария apply
  const ex=main.querySelector("#ex");
  if(ex&&typeof experiments==="function"&&typeof EXP_SYN!=="undefined"){ex.innerHTML="";
    experiments(ex,EXP_SYN,"synapse",set=>{S.pre=null;S.p=M.params0();mark();busy=1;try{ap(set||{})}finally{busy=0}})}
  mark();
  (window.__cleanups=window.__cleanups||[]).push(()=>{S.p=M.params0();S.s=null;S.pre="norm";
    if(window.__synApply===ap){try{delete window.__synApply}catch(e){window.__synApply=undefined}}});
}

// ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
const li=a=>"<ul>"+a.map(x=>`<li>${x}</li>`).join("")+"</ul>";
const ol=a=>"<ol>"+a.map(x=>`<li>${x}</li>`).join("")+"</ol>";
const fig=n=>{try{return typeof BF!=="undefined"&&BF[n]?BF[n]():undefined}catch(e){return undefined}};
const book={
 title:L("Нервно-мускулен синапс","Neuromuscular junction"),
 lead:L("Всяко скелетно мускулно влакно получава команда от един моторен неврон през една крайна пластинка. Акционният потенциал на аксона се превръща в химичен сигнал (ацетилхолин, ACh) и обратно в акционен потенциал на влакното — с голям резерв, така че нормално нито един импулс не се губи. Болестите и лекарствата тук действат или преди цепката (освобождаване), или след нея (рецептори, AChE).","Each skeletal muscle fibre is commanded by one motor neuron through one end plate. The axon's action potential is turned into a chemical signal (acetylcholine, ACh) and back into an action potential of the fibre — with a large reserve, so that normally no impulse is lost. Diseases and drugs act here either before the cleft (release) or after it (receptors, AChE)."),
 adv:L("3D модел на крайната пластинка по етапи и модел на предаването с кванти, улеснение и фактор на сигурност · Guyton & Hall, 14 изд., гл. 7; Boron & Boulpaep, 3 изд., гл. 8; Dodge и Rahamimoff, 1967; Wood и Slater, 2001","Staged 3D model of the end plate and a transmission model with quanta, facilitation and a safety factor · Guyton & Hall, 14th ed., ch. 7; Boron & Boulpaep, 3rd ed., ch. 8; Dodge and Rahamimoff, 1967; Wood and Slater, 2001"),
 secs:[
  {h:L("Цел","Purpose"),fig:fig("nmj"),cap:L("Схема на нервно-мускулния синапс.","Diagram of the neuromuscular junction."),
   html:L("<p>Синапсът трябва да предаде <b>всеки</b> импулс на моторния неврон на мускулното влакно — бързо (закъснение около 0,5 ms), еднопосочно и без да се изтощава при обичайните честоти. За разлика от синапсите в ЦНС тук няма сумация и няма задръжни входове: един нервен АП дава един мускулен АП.</p><p>Окончанието на аксона лежи в улей на мускулната мембрана. Между тях е <b>синаптичната цепка</b> (20–30 nm) с базална ламина, в която е закрепена <b>ацетилхолинестеразата</b> (AChE). Мускулната мембрана образува гънки: по върховете им са никотиновите рецептори (nAChR), в дъното — волтаж-зависимите Na⁺ канали.</p>",
    "<p>The junction must pass <b>every</b> impulse of the motor neuron on to the muscle fibre — quickly (a delay of about 0.5 ms), in one direction and without running down at ordinary rates. Unlike synapses in the CNS there is no summation and no inhibitory input: one nerve AP gives one muscle AP.</p><p>The axon ending lies in a gutter of the muscle membrane. Between them is the <b>synaptic cleft</b> (20–30 nm) with a basal lamina in which <b>acetylcholinesterase</b> (AChE) is anchored. The muscle membrane is folded: nicotinic receptors (nAChR) sit on the crests, voltage-gated Na⁺ channels in the depths.</p>")},
  {h:L("Норма","Normal values"),
   html:L("<p>Стойностите са от Guyton, гл. 7, и от модела на темата:</p>","<p>The values are from Guyton, ch. 7, and from the model of this topic:</p>")+li([
    L("в окончанието има около <b>300 000 везикули</b>; един везикул = един <b>квант</b> ≈ 10 000 молекули ACh;","the ending holds about <b>300,000 vesicles</b>; one vesicle = one <b>quantum</b> ≈ 10,000 ACh molecules;"),
    L("един нервен АП освобождава около <b>125 кванта</b>;","one nerve AP releases about <b>125 quanta</b>;"),
    L("спонтанното сливане на един везикул дава миниатюрен потенциал (MEPP) ≈ 0,4 mV;","spontaneous fusion of a single vesicle gives a miniature potential (MEPP) of ≈ 0.4 mV;"),
    L("потенциалът на крайната пластинка (<b>EPP</b>) е 50–75 mV над покоя от −90 mV (в модела 73 mV);","the end-plate potential (<b>EPP</b>) is 50–75 mV above the −90 mV resting level (73 mV in the model);"),
    L("прагът на мускулния АП е около −55 mV, тоест нужни са 35 mV; за тях стигат около 40 кванта;","the threshold of the muscle AP is about −55 mV, so 35 mV are needed; about 40 quanta are enough for that;"),
    L("<b>фактор на сигурност</b> ≈ 3 (в модела 125 / 39,5 = 3,2);","<b>safety factor</b> ≈ 3 (125 / 39.5 = 3.2 in the model);"),
    L("AChE разгражда ACh за 1–2 ms.","AChE breaks ACh down within 1–2 ms.")])},
  {h:L("Механизъм","Mechanism"),
   html:ol([
    L("АП стига окончанието и го деполяризира от −80 до +30 mV.","The AP reaches the ending and depolarizes it from −80 to +30 mV."),
    L("Отварят се волтаж-зависимите <b>Ca²⁺ канали Cav2.1</b> (P/Q) в активните зони. До тях [Ca²⁺] скача от 0,1 до десетки µmol/L.","Voltage-gated <b>Cav2.1 (P/Q) Ca²⁺ channels</b> in the active zones open. Next to them [Ca²⁺] jumps from 0.1 to tens of µmol/L."),
    L("<b>Синаптотагминът</b> свързва Ca²⁺, а SNARE белтъците (синаптобревин, синтаксин, SNAP-25) се затягат като цип и сливат везикула с мембраната.","<b>Synaptotagmin</b> binds Ca²⁺ and the SNARE proteins (synaptobrevin, syntaxin, SNAP-25) zipper up and fuse the vesicle with the membrane."),
    L("ACh се изсипва в цепката и я пресича за части от милисекундата.","ACh pours into the cleft and crosses it in a fraction of a millisecond."),
    L("<b>Две молекули ACh</b> се свързват с един nAChR. Каналът се отваря за Na⁺ (навътре) и K⁺ (навън); обратният му потенциал е около 0 mV.","<b>Two ACh molecules</b> bind to one nAChR. The channel opens for Na⁺ (in) and K⁺ (out); its reversal potential is about 0 mV."),
    L("Получава се EPP. Той отваря Na⁺ каналите в дъното на гънките и тръгва мускулен АП.","An EPP results. It opens the Na⁺ channels in the depths of the folds and a muscle AP starts."),
    L("AChE разцепва ACh на ацетат и холин; холинът се връща в окончанието и от него се синтезира нов ACh.","AChE splits ACh into acetate and choline; choline is taken back into the ending and new ACh is made from it.")])},
  {h:L("Регулация: какво определя силата на предаването","Regulation: what sets the strength of transmission"),fig:fig("epp"),cap:L("Нормалният EPP е много над прага. При кураре той остава под прага и мускулът не се съкращава.","The normal EPP is far above threshold. With curare it stays below threshold and the muscle does not contract."),
   html:li([
    L("<b>Ca²⁺ и Mg²⁺.</b> Освобождаването расте приблизително с <b>четвъртата степен</b> на входа на Ca²⁺. При [Ca²⁺] 0,5 вместо 1,2 mmol/L квантите са 10 вместо 125 и EPP е само 4 mV. Mg²⁺ се конкурира с Ca²⁺ и потиска освобождаването.","<b>Ca²⁺ and Mg²⁺.</b> Release rises roughly with the <b>fourth power</b> of Ca²⁺ entry. At [Ca²⁺] 0.5 instead of 1.2 mmol/L there are 10 quanta instead of 125 and the EPP is only 4 mV. Mg²⁺ competes with Ca²⁺ and depresses release."),
    L("<b>Честота.</b> При серия от импулси действат две противоположни неща: готовият запас везикули намалява (EPP пада с 5–10 %), а остатъчният Ca²⁺ в окончанието <b>улеснява</b> следващото освобождаване. В здрав синапс резервът покрива и двете.","<b>Rate.</b> During a train two opposite things act: the ready pool of vesicles runs down (the EPP falls by 5–10 %), while residual Ca²⁺ in the ending <b>facilitates</b> the next release. In a healthy junction the reserve covers both."),
    L("<b>Умора.</b> Над около 100 импулса в секунда везикулите се изчерпват и предаването отслабва.","<b>Fatigue.</b> Above about 100 impulses per second the vesicles run out and transmission weakens."),
    L("<b>AChE.</b> Колкото по-бавно се разгражда ACh, толкова по-дълго са отворени рецепторите и толкова по-голям е EPP.","<b>AChE.</b> The more slowly ACh is broken down, the longer the receptors stay open and the larger the EPP."),
    L("<b>Брой рецептори.</b> EPP е пропорционален на броя на работещите nAChR.","<b>Number of receptors.</b> The EPP is proportional to the number of working nAChRs.")])},
  {h:L("Клиника","Clinical"),
   html:li([
    L("<b>Миастения гравис</b> — антитела срещу nAChR (постсинаптичен дефект). При 25 % рецептори факторът на сигурност е 1,19: първият импулс минава, но при серия 3 Hz EPP пада от 39 на 34 mV и само 3 от 10 стимула дават АП — <b>декремент</b>. Слабостта се засилва при усилие.","<b>Myasthenia gravis</b> — antibodies against nAChR (a postsynaptic defect). With 25 % of the receptors the safety factor is 1.19: the first impulse gets through, but in a 3 Hz train the EPP falls from 39 to 34 mV and only 3 of 10 stimuli give an AP — a <b>decrement</b>. The weakness worsens with effort."),
    L("<b>Неостигмин, физостигмин</b> — обратими инхибитори на AChE. При същата миастения факторът се връща на 2,5 и минават 10 от 10 стимула. Нервнопаралитичните газове блокират AChE необратимо.","<b>Neostigmine, physostigmine</b> — reversible AChE inhibitors. In the same myasthenia the safety factor returns to 2.5 and 10 of 10 stimuli get through. Nerve gases block AChE irreversibly."),
    L("<b>Синдром на Ламберт–Итън</b> — антитела срещу Cav2.1 (пресинаптичен дефект), често при дребноклетъчен рак на белия дроб. При 60 % канали се освобождават 25 кванта и първият EPP е 18 mV (под прага). При 50 Hz остатъчният Ca²⁺ вдига EPP до 40 mV — <b>инкремент</b> 225 %; силата нараства след кратко усилие.","<b>Lambert–Eaton syndrome</b> — antibodies against Cav2.1 (a presynaptic defect), often with small-cell lung cancer. With 60 % of the channels 25 quanta are released and the first EPP is 18 mV (below threshold). At 50 Hz residual Ca²⁺ raises the EPP to 40 mV — an <b>increment</b> of 225 %; strength grows after brief effort."),
    L("<b>Ботулинов токсин</b> — разцепва SNARE белтъците и спира екзоцитозата. При 80 % блок: 25 кванта, EPP 18 mV, вяла парализа. Рецепторите са здрави.","<b>Botulinum toxin</b> — cleaves the SNARE proteins and stops exocytosis. With an 80 % block: 25 quanta, EPP 18 mV, flaccid paralysis. The receptors are intact."),
    L("<b>Кураре</b> (d-тубокурарин и съвременните недеполяризиращи релаксанти) — конкурентен антагонист на nAChR. При TOF (4 стимула × 2 Hz) четвъртият отговор е по-слаб от първия (затихване); блокът се снема с неостигмин.","<b>Curare</b> (d-tubocurarine and the modern non-depolarizing relaxants) — a competitive nAChR antagonist. In TOF (4 stimuli × 2 Hz) the fourth response is weaker than the first (fade); the block is reversed by neostigmine."),
    L("<b>Сукцинилхолин</b> — агонист, който AChE не разгражда: държи пластинката деполяризирана, Na⁺ каналите около нея се инактивират (деполяризиращ блок, без затихване при TOF).","<b>Succinylcholine</b> — an agonist that AChE does not break down: it keeps the end plate depolarized and the Na⁺ channels around it inactivate (depolarizing block, no TOF fade)."),
    L("<b>Хипермагнезиемия</b> и ниският Ca²⁺ намаляват освобождаването на ACh; затова Mg²⁺ усилва действието на миорелаксантите.","<b>Hypermagnesaemia</b> and low Ca²⁺ reduce ACh release; this is why Mg²⁺ potentiates muscle relaxants.")])}
 ],
 key:[
  L("<b>Един АП → около 125 кванта ACh → EPP 50–75 mV → мускулен АП.</b> Няма сумация.","<b>One AP → about 125 quanta of ACh → EPP 50–75 mV → muscle AP.</b> No summation."),
  L("<b>Фактор на сигурност ≈ 3:</b> освобождава се три пъти повече ACh от нужното.","<b>Safety factor ≈ 3:</b> three times more ACh is released than needed."),
  L("<b>Освобождаването зависи от Ca²⁺ на четвърта степен;</b> Mg²⁺ и ботулиновият токсин го потискат.","<b>Release depends on the fourth power of Ca²⁺;</b> Mg²⁺ and botulinum toxin depress it."),
  L("<b>Постсинаптичен дефект (миастения, кураре) → декремент;</b> пресинаптичен (Ламберт–Итън) → инкремент при висока честота.","<b>Postsynaptic defect (myasthenia, curare) → decrement;</b> presynaptic (Lambert–Eaton) → increment at a high rate."),
  L("<b>AChE прекратява сигнала за 1–2 ms;</b> неостигминът я потиска и вдига EPP.","<b>AChE ends the signal within 1–2 ms;</b> neostigmine inhibits it and raises the EPP.")
 ]
};

// експериментите от spec заменят старите на място (EXP_SYN се чете по препратка от статистиките); старите отговори се чистят веднъж
try{if(typeof EXP_SYN!=="undefined"&&typeof EXP!=="undefined"){EXP_SYN.splice(0,EXP_SYN.length,...EXP);
  if(typeof store!=="undefined"&&!store.get("exp_synapse_v2",0)){store.set("exp_synapse",{});store.set("exp_synapse_v2",1)}}}catch(e){console.error(e)}
// EN: текстовете на стария изглед вече са в en.js; тук е само заглавието на раздела
Object.assign(EN,{"Нервно-мускулен синапс — PhysioNova":"Neuromuscular junction — PhysioNova"});
// i18n.js помни липсващия превод отпреди зареждането на този файл, затова заглавието се поправя пряко (като в neuron3d.js)
{const TT="Нервно-мускулен синапс — PhysioNova",fix=()=>{if(document.title===TT&&T_(book.title)!==book.title)document.title=EN[TT]};
 try{const te=document.querySelector("title");if(te&&window.MutationObserver)new MutationObserver(fix).observe(te,{childList:true,characterData:true,subtree:true});fix()}catch(e){}}
// view е обвивка: първо вика стария viewSynapse, после добавя картата; stage не се подава → STAGES.synapse (STG_NMJ) остава
// EN за текстовете на старите сцени (събрани с __HARVEST)
Object.assign(EN,{"<i class=\"dot\" style=\"background:#b197fc\"></i>ACh (ацетил)": "<i class=\"dot\" style=\"background:#b197fc\"></i>ACh (acetyl)", "<i class=\"box\" style=\"background:#f06595\"></i>синаптотагмин": "<i class=\"box\" style=\"background:#f06595\"></i>synaptotagmin", "<i class=\"box\" style=\"background:#ff6b6b\"></i>деполяризация": "<i class=\"box\" style=\"background:#ff6b6b\"></i>depolarization", "<i style=\"background:#c98a84\"></i>рецептори (светят при отваряне)": "<i style=\"background:#c98a84\"></i>receptors (glow when open)", "<i style=\"background:#C8102E\"></i>мембранен потенциал на крайната пластинка / влакното": "<i style=\"background:#C8102E\"></i>end-plate / fibre membrane potential", "<i style=\"background:#4F79B3\"></i>EPP с мускулен АП": "<i style=\"background:#4F79B3\"></i>EPP with a muscle AP", "<i style=\"background:#C8102E\"></i>EPP под прага": "<i style=\"background:#C8102E\"></i>subthreshold EPP", "Нервно-мускулен синапс — PhysioNova": "Neuromuscular synapse — PhysioNova", "синаптотагмин": "synaptotagmin", "Стойностите са от Guyton, гл. 7, и от модела на темата:": "The values are from Guyton, ch. 7, and from the topic's model:", "Vₘ на терминала: <b>-# mV</b>": "Terminal Vₘ: <b>-# mV</b>", "Vₘ на терминала: <b># mV</b>": "Terminal Vₘ: <b># mV</b>", "<b>Покой.</b> Натисни „Стимулирай“. Синапсът е еднопосочен химичен „усилвател“ с фактор на сигурност около 3.": "<b>Rest.</b> Press “Stimulate”. The synapse is a one-way chemical “amplifier” with a safety factor of about 3.", "Синапсът трябва да предаде <b>всеки</b> импулс на моторния неврон на мускулното влакно — бързо (закъснение около 0,5 ms), еднопосочно и без да се изтощава при обичайните честоти. За разлика от синапсите в ЦНС тук няма сумация и няма задръжни входове: един нервен АП дава един мускулен АП.": "The synapse must relay <b>every</b> impulse of the motor neuron to the muscle fibre — fast (≈ 0.5 ms delay), one-way and without fatiguing at ordinary frequencies. Unlike CNS synapses, there is no summation and no inhibitory input here: one nerve AP gives one muscle AP.", "Окончанието на аксона лежи в улей на мускулната мембрана. Между тях е <b>синаптичната цепка</b> (20–30 nm) с базална ламина, в която е закрепена <b>ацетилхолинестеразата</b> (AChE). Мускулната мембрана образува гънки: по върховете им са никотиновите рецептори (nAChR), в дъното — волтаж-зависимите Na⁺ канали.": "The axon terminal lies in a gutter of the muscle membrane. Between them is the <b>synaptic cleft</b> (20–30 nm) with a basal lamina in which <b>acetylcholinesterase</b> (AChE) is anchored. The muscle membrane forms folds: nicotinic receptors (nAChR) sit on their crests, voltage-gated Na⁺ channels in the troughs.", "АП се провежда по моторния аксон до пресинаптичния терминал. Деполяризацията на мембраната (червената вълна) премества волтажните сензори (S4) на <b>Cav2.1 (P/Q-тип)</b> Ca²⁺ каналите в активните зони.": "The AP travels down the motor axon to the presynaptic terminal. Membrane depolarization (the red wave) moves the voltage sensors (S4) of the <b>Cav2.1 (P/Q-type)</b> Ca²⁺ channels in the active zones."});
zRegister(ID,{name:L("Нервно-мускулен синапс","Neuromuscular junction"),view,book,tests,gl,en:EN});
})();
