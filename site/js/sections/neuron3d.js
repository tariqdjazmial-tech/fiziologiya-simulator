/* ===== neuron3d: Невронът — хибридно надграждане (модел, пресети, урок, тест, речник, експерименти, EN) =====
   Спецификация: design/topics/neuron3d/spec.json. Модел: design/topics/neuron3d/model-ref.js (буквално; init е разделен на buildCable + settle).
   Старият изглед viewNeuron3D (3D неврон, мембрана на сондата) и STAGES.neuron3d остават. Тук:
   - window.__M.neuron3d: кабел 6 + 100 сегмента с Hodgkin–Huxley; добавени са температура (Q10 = 3) и демиелинизирано огнище;
   - глобалните makeCable/stepCable се заменят с версиите от модела (при стойности по подразбиране резултатът е побитово същият);
   - window.__S.neuron3d = {p, s}: p държи разширенията T, demyN, demyNa, demyDeg, които makeCable чете;
   - карта „Пресети“ под контролите, нов урок, тест, речник и експерименти (GEN блокът се пише от gen-section.py).
   Единици: mV, ms, µA/cm², mS/cm², µF/cm², °C. */
(function () {
"use strict";
const ID = "neuron3d";
// ====================== МОДЕЛ (без DOM) ======================
function vtrap(x,y){return Math.abs(x/y)<1e-6? y*(1-x/y/2) : x/(Math.exp(x/y)-1)}
const CAB_NS=6,CAB_NA=100;
function makeCable(o){
  const N=CAB_NS+CAB_NA,c={N,V:new Float64Array(N).fill(-65),m:new Float64Array(N).fill(0.053),h:new Float64Array(N).fill(0.596),n:new Float64Array(N).fill(0.318),
    C:new Float64Array(N),gNa:new Float64Array(N),gK:new Float64Array(N),gL:new Float64Array(N),node:new Uint8Array(N),gc:o.myelin?30:10,dt:o.myelin?0.0005:0.005};
  for(let i=0;i<N;i++){let s=1,C=1,gl=0.3,nd=1;
    if(i<CAB_NS-2)s=0.4;else if(i<CAB_NS)s=1.6;
    else if(o.myelin){if((i-CAB_NS)%8!==0){s=0;C=0.04;gl=0.005;nd=0}else s=3}
    c.C[i]=C;c.gNa[i]=120*s*o.na;c.gK[i]=s>0?36*Math.max(s,0.4)*o.k:0;c.gL[i]=gl;c.node[i]=nd}
  c.dV=new Float64Array(N);return c}
function stepCable(c,I,idx){
  const {N,V,m,h,n,dV}=c,dt=c.dt,dg=dt*(c.phi||1);
  for(let i=0;i<N;i++){const v=V[i];
    if(c.gNa[i]>0||c.gK[i]>0||c.node[i]){
      const am=0.1*vtrap(-(v+40),10),bm=4*Math.exp(-(v+65)/18),ah=0.07*Math.exp(-(v+65)/20),bh=1/(1+Math.exp(-(v+35)/10)),an=0.01*vtrap(-(v+55),10),bn=0.125*Math.exp(-(v+65)/80);
      m[i]+=dg*(am*(1-m[i])-bm*m[i]);h[i]+=dg*(ah*(1-h[i])-bh*h[i]);n[i]+=dg*(an*(1-n[i])-bn*n[i])}
    const iNa=c.gNa[i]*m[i]*m[i]*m[i]*h[i]*(v-50),iK=c.gK[i]*Math.pow(n[i],4)*(v+77),iL=c.gL[i]*(v-(c.node[i]?-54.4:-65));
    let ic=0;if(i>0)ic+=c.gc*(V[i-1]-v);if(i<N-1)ic+=c.gc*(V[i+1]-v);
    dV[i]=(-(iNa+iK+iL)+ic+((i===idx||i===idx+1)?I:0))/c.C[i]}
  for(let i=0;i<N;i++)V[i]+=dt*dV[i];
}
function settleCable(c){for(let t=0;t<30;t+=c.dt)stepCable(c,0,-5)}

// ---- обвивка ----
const N = CAB_NS + CAB_NA, AIS = CAB_NS - 1, TERM = N - 1, MID = CAB_NS + 48;
const LES0 = 24;          // първият оголен интернодий започва след възела при аксонен сегмент 24
const T0 = 1, TSTIM = 1;  // стимулът започва 1 ms след началото и трае 1 ms (както trigger в стария изглед)
const SEG_MM = 0.125;     // учебен мащаб: 8 сегмента = 1 интернодий = 1 mm (Guyton гл. 5: възли на 1–3 mm)
const VX = -20;           // mV, ниво за отчитане на фронта
const M = {
  CAB_NS, CAB_NA, makeCable, stepCable, settleCable, vtrap,
  params0() { return { myelin: 0, na: 1, k: 1, amp: 40, site: "soma", T: 37, demyN: 0, demyDeg: 1, demyNa: 1 }; },
  // строи кабела с разширенията (температура, демиелинизирано огнище), без да го уравновесява
  buildCable(p) {
    const c = makeCable({ myelin: p.myelin ? 1 : 0, na: p.na, k: p.k });
    c.phi = Math.pow(3, ((p.T == null ? 37 : p.T) - 37) / 10);
    const nd = p.myelin ? Math.max(0, Math.min(8, Math.round(p.demyN || 0))) : 0, dg = Math.max(0, Math.min(1, p.demyDeg == null ? 1 : p.demyDeg));
    for (let k = 0; k < nd; k++) for (let j = 1; j < 8; j++) {
      const i = CAB_NS + LES0 + 8 * k + j; c.C[i] = 0.04 + 0.96 * dg; c.gL[i] = 0.005 + 0.295 * dg;
    }
    for (let k = 1; k <= nd; k++) c.gNa[CAB_NS + LES0 + 8 * k] *= (p.demyNa == null ? 1 : p.demyNa);
    return c;
  },
  init(p) {
    const c = M.buildCable(p);
    settleCable(c);
    const a = p.site === "mid" ? CAB_NS + 56 : CAB_NS + 8, b = CAB_NS + 96;
    return { c, t: 0, iA: a, iB: b, tA: -1, tB: -1, tAIS: -1, tTerm: -1, nAP: 0, nAIS: 0,
      pkSoma: c.V[0], pkAIS: c.V[AIS], pkTerm: c.V[TERM], pA: c.V[a], pB: c.V[b], pS: c.V[AIS], pT: c.V[TERM] };
  },
  step(s, p, dt) {
    const c = s.c, V = c.V, n = Math.max(1, Math.round(dt / c.dt)), idx = p.site === "mid" ? MID : 0;
    for (let k = 0; k < n; k++) {
      stepCable(c, (s.t >= T0 && s.t < T0 + TSTIM) ? p.amp : 0, idx); s.t += c.dt;
      const vA = V[s.iA], vB = V[s.iB], vS = V[AIS], vT = V[TERM];
      if (s.tA < 0 && s.pA < VX && vA >= VX) s.tA = s.t;
      if (s.tB < 0 && s.pB < VX && vB >= VX) s.tB = s.t;
      if (s.pS < VX && vS >= VX) { s.nAIS++; if (s.tAIS < 0) s.tAIS = s.t; }
      if (s.pT < VX && vT >= VX) { s.nAP++; if (s.tTerm < 0) s.tTerm = s.t; }
      s.pA = vA; s.pB = vB; s.pS = vS; s.pT = vT;
      if (V[0] > s.pkSoma) s.pkSoma = V[0]; if (vS > s.pkAIS) s.pkAIS = vS; if (vT > s.pkTerm) s.pkTerm = vT;
    }
    return s;
  },
  derived(s, p) {
    const c = s.c, ok = s.tA > 0 && s.tB > s.tA, v = ok ? (s.iB - s.iA) / (s.tB - s.tA) : 0;
    return {
      Vm_soma: c.V[0], Vm_AIS: c.V[AIS], Vm_term: c.V[TERM],
      Vpk_soma: s.pkSoma, Vpk_AIS: s.pkAIS, Vpk_term: s.pkTerm,
      reached: s.tTerm > 0 ? 1 : 0, t_arr: s.tTerm > 0 ? s.tTerm - T0 : -1, t_AIS: s.tAIS > 0 ? s.tAIS - T0 : -1,
      v_seg: v, v_ms: v * SEG_MM, nAP: s.nAP, nAIS: s.nAIS, phi: c.phi
    };
  }
};
(window.__M = window.__M || {})[ID] = M;
if (typeof document === "undefined" || typeof zRegister !== "function") return;   // Node: само моделът

// ====================== БРАУЗЪР ======================
const T_=x=>(window.T?window.T(x):x),EN=(window.__EN=window.__EN||{}),L=(bg,en)=>{if(en)EN[bg]=en;return bg};
const S=((window.__S=window.__S||{})[ID]={p:M.params0(),s:null,pre:"norm"});
const OLDV=(typeof VIEWS!=="undefined"&&VIEWS[ID])||(typeof viewNeuron3D==="function"?viewNeuron3D:null);
// глобалните функции на кабела (index.html) → версиите от модела; разширенията идват от S.p
const cableOf=o=>{const x=S.p||{};return M.buildCable({myelin:o.myelin,na:o.na,k:o.k,T:x.T,demyN:x.demyN,demyNa:x.demyNa,demyDeg:x.demyDeg})};
// през window: в този обхват makeCable/stepCable са локалните функции на модела; глобалните декларации са свойства на window
try{if(typeof window.makeCable==="function"&&typeof window.stepCable==="function"){window.makeCable=cableOf;window.stepCable=M.stepCable}}catch(e){console.error(e)}
/*GEN:BEGIN*/
const tests=[
 {q:L("По Guyton началният сегмент на аксона има най-нисък праг, защото там:","According to Guyton, the initial segment of the axon has the lowest threshold because there:"),
  opts:[L("мембраната е най-тънка","the membrane is thinnest"),L("липсват K⁺ канали","there are no K⁺ channels"),L("Na⁺ каналите са ≈7 пъти по-гъсти","Na⁺ channels are ≈7 times denser"),L("свършват повечето възбудни синапси на неврона","most excitatory synapses of the neuron end")],a:2,lvl:"R",stg:3,
  why:[L("Дебелината на двуслоя е еднаква навсякъде и не определя прага.","The bilayer has the same thickness everywhere and does not set the threshold."),
   L("K⁺ канали има и в началния сегмент; те реполяризират АП.","The initial segment also has K⁺ channels; they repolarise the AP."),
   L("Гъстите Na⁺ канали дават достатъчен входящ ток още при ≈ −45 mV, докато сомата би искала +30 до +40 mV деполяризация.","The dense Na⁺ channels give enough inward current already at ≈ −45 mV, whereas the soma would need +30 to +40 mV of depolarisation."),
   L("Синапсите са главно по дендритите и сомата, не по началния сегмент.","Synapses lie mainly on the dendrites and soma, not on the initial segment.")],
  expl:L("Guyton гл. 46: прагът в началния сегмент е ≈ −45 mV (EPSP +20 mV), защото плътността на волтаж-зависимите Na⁺ канали е около 7 пъти по-голяма.","Guyton ch. 46: the threshold in the initial segment is ≈ −45 mV (EPSP of +20 mV) because the density of voltage-gated Na⁺ channels is about 7 times greater.")},
 {q:L("Кои клетки образуват миелина в периферните нерви?","Which cells form myelin in peripheral nerves?"),
  opts:[L("Швановите клетки","Schwann cells"),L("Олигодендроцитите","Oligodendrocytes"),L("Астроцитите","Astrocytes"),L("Сателитните клетки","Satellite cells")],a:0,lvl:"R",stg:5,
  why:[L("Всяка Шванова клетка се навива около един интернодий на един аксон.","Each Schwann cell wraps one internode of one axon."),
   L("Олигодендроцитите миелинизират в ЦНС, по няколко аксона всеки.","Oligodendrocytes myelinate in the CNS, several axons each."),
   L("Астроцитите поддържат средата и бариерата, но не правят миелин.","Astrocytes maintain the milieu and the barrier but make no myelin."),
   L("Сателитните клетки обвиват телата на невроните в ганглиите.","Satellite cells surround neuronal cell bodies in ganglia.")],
  expl:L("Guyton гл. 5: Швановата клетка се увива многократно около аксона; между две клетки остава възел на Ранвие (2–3 µm).","Guyton ch. 5: the Schwann cell wraps around the axon many times; a node of Ranvier (2–3 µm) is left between two cells.")},
 {q:L("АП, тръгнал от началния сегмент, не се връща назад, защото:","An AP that started in the initial segment does not travel back because:"),
  opts:[L("миелинът спира обратния ток","myelin stops the backward current"),L("зад вълната Na⁺ каналите са инактивирани","behind the wave the Na⁺ channels are inactivated"),L("Na⁺ каналите пропускат ток само в посока напред","Na⁺ channels conduct current only in the forward direction"),L("аксонът се стеснява към края","the axon narrows towards its end")],a:1,lvl:"U",stg:6,
  why:[L("Локалният ток тече и назад; миелинът не различава посоките.","Local current also flows backwards; myelin does not tell directions apart."),
   L("Мембраната зад фронта е рефрактерна и токът назад не може да я възбуди отново.","The membrane behind the front is refractory, so the backward current cannot re-excite it."),
   L("Каналът няма посока по дължината на аксона; пропуска Na⁺ навътре.","The channel has no direction along the axon; it lets Na⁺ in."),
   L("Диаметърът влияе на скоростта, не на посоката.","Diameter affects speed, not direction.")],
  expl:L("Guyton гл. 5: изкуствено възбуден в средата аксон провежда в двете посоки. В симулацията: стимул в средата → АП стига и сомата (+36 mV).","Guyton ch. 5: an axon excited in the middle conducts both ways. In the simulation: a mid-axon stimulus → the AP also reaches the soma (+36 mV).")},
 {q:L("EPSP от далечен дендрит е по-малък в сомата, отколкото на мястото си. Защо?","An EPSP from a distal dendrite is smaller at the soma than at its origin. Why?"),
  opts:[L("Na⁺ каналите по пътя постепенно се инактивират","Na⁺ channels along the way gradually become inactivated"),L("K⁺ помпата го неутрализира","the K⁺ pump neutralises it"),L("EPSP е „всичко или нищо“","an EPSP is all-or-none"),L("токът изтича през мембраната по пътя","current leaks out through the membrane on the way")],a:3,lvl:"U",stg:1,
  why:[L("Пасивното разпространение не изисква волтаж-зависими канали.","Passive spread needs no voltage-gated channels."),
   L("Na⁺/K⁺ помпата е твърде бавна, за да промени един EPSP.","The Na⁺/K⁺ pump is far too slow to change a single EPSP."),
   L("Това важи за АП; EPSP е градуиран.","That applies to the AP; an EPSP is graded."),
   L("Това е електротонично затихване: част от тока излиза през каналите на покоя и зарежда капацитета.","This is electrotonic decrement: part of the current leaves through resting channels and charges the capacitance.")],
  expl:L("Guyton гл. 46 (електротонично провеждане в дендритите). В модела подпрагов стимул 15 µA/cm² дава −56 mV в сомата, но само −63 mV в началния сегмент.","Guyton ch. 46 (electrotonic conduction in dendrites). In the model a subthreshold 15 µA/cm² stimulus gives −56 mV in the soma but only −63 mV in the initial segment.")},
 {q:L("Един бутон дава EPSP 0,5–1 mV, а до прага трябват ≈20 mV. Как невронът го достига?","One bouton gives an EPSP of 0.5–1 mV, yet ≈20 mV is needed to reach threshold. How does the neuron get there?"),
  opts:[L("много синапси се активират заедно","many synapses are active together"),L("един EPSP се усилва активно по дендрита","a single EPSP is amplified on the way"),L("прагът пада при всеки EPSP","the threshold falls with each EPSP"),L("един бутон е достатъчен","one bouton is enough")],a:0,lvl:"U",stg:2,
  why:[L("Пространствената сумация събира 40–80 EPSP; бързо повторените се сумират и във времето.","Spatial summation adds 40–80 EPSPs; rapidly repeated ones also sum in time."),
   L("Дендритът провежда пасивно; EPSP намалява, не расте.","The dendrite conducts passively; the EPSP shrinks, it does not grow."),
   L("Прагът се определя от Na⁺ каналите и не се мести от всеки EPSP.","Threshold is set by the Na⁺ channels and does not move with each EPSP."),
   L("Така е в нервно-мускулния синапс, не в централния неврон.","That is true at the neuromuscular junction, not in a central neuron.")],
  expl:L("Guyton гл. 46: покой −65 mV, праг ≈ −45 mV; нужни са 40–80 едновременни разряда. В симулацията 25 µA/cm² не дават АП, а 27 дават.","Guyton ch. 46: rest −65 mV, threshold ≈ −45 mV; 40–80 simultaneous discharges are needed. In the simulation 25 µA/cm² gives no AP, 27 does.")},
 {q:L("Защо миелинът ускорява провеждането?","Why does myelin speed up conduction?"),
  opts:[L("Под него има повече Na⁺ канали, отколкото във възлите","There are more Na⁺ channels under it than at the nodes"),L("Самият миелин провежда тока","Myelin itself conducts the current"),L("Намалява капацитета и изтичането на мембраната","It lowers membrane capacitance and leak"),L("Увеличава диаметъра на аксона","It increases the axon diameter")],a:2,lvl:"U",stg:4,
  why:[L("Под миелина почти няма Na⁺ канали; те са събрани във възлите.","There are almost no Na⁺ channels under myelin; they cluster at the nodes."),
   L("Миелинът е изолатор; токът тече в аксоплазмата.","Myelin is an insulator; current flows in the axoplasm."),
   L("Малко заряд се губи и трупа по пътя, затова следващият възел стига прага бързо.","Little charge is lost or stored on the way, so the next node reaches threshold quickly."),
   L("Миелинът обвива аксона, но не променя неговия диаметър.","Myelin wraps the axon but does not change its diameter.")],
  expl:L("Guyton гл. 5: миелинът намалява йонния поток ≈5000 пъти и капацитета ≈50 пъти. В модела: 4,2 срещу 0,84 m/s (5 пъти).","Guyton ch. 5: myelin reduces ion flow ≈5000-fold and capacitance ≈50-fold. In the model: 4.2 versus 0.84 m/s (5-fold).")},
 {q:L("Две миелинизирани влакна: Aα с диаметър 15 µm и Aδ с 3 µm. Колко пъти по-бързо е Aα?","Two myelinated fibres: Aα, 15 µm in diameter, and Aδ, 3 µm. How many times faster is Aα?"),
  opts:[L("≈ 2 пъти","≈ 2-fold"),L("≈ 5 пъти","≈ 5-fold"),L("≈ 25 пъти","≈ 25-fold"),L("Еднакво бързи са","They are equally fast")],a:1,lvl:"A",stg:5,
  why:[L("Корен от диаметъра важи за немиелинизираните влакна.","The square root of diameter applies to unmyelinated fibres."),
   L("При миелинизираните скоростта е пропорционална на диаметъра: ≈90 срещу ≈18 m/s.","In myelinated fibres velocity is proportional to diameter: ≈90 versus ≈18 m/s."),
   L("Скоростта не расте с квадрата на диаметъра.","Velocity does not rise with the square of diameter."),
   L("По-дебелият аксон има по-малко надлъжно съпротивление и по-дълги интернодии.","A thicker axon has lower axial resistance and longer internodes.")],
  expl:L("Правило на Hursh: v (m/s) ≈ 6 × диаметъра (µm) при миелинизирани влакна; при немиелинизирани v ∝ √d (Boron гл. 7).","Hursh's rule: v (m/s) ≈ 6 × diameter (µm) in myelinated fibres; in unmyelinated fibres v ∝ √d (Boron ch. 7).")},
 {q:L("Жена на 30 г. с множествена склероза вижда замъглено след горещ душ; след охлаждане зрението се връща. Най-вероятният механизъм:","A 30-year-old woman with multiple sclerosis has blurred vision after a hot shower; it returns after cooling. The most likely mechanism:"),
  opts:[L("по-краткият АП не стига да възбуди оголения участък","the shorter AP fails to excite the bare segment"),L("топлината разрушава още миелин в зрителния нерв за минути","heat destroys more myelin in the optic nerve within minutes"),L("Na⁺/K⁺ помпата спира","the Na⁺/K⁺ pump stops"),L("фоторецепторите се инактивират","the photoreceptors inactivate")],a:0,lvl:"A",stg:5,
  why:[L("Топлината ускорява инактивацията на Na⁺ каналите; при малък резерв токът вече не стига и провеждането блокира обратимо.","Heat speeds Na⁺ channel inactivation; with a small safety margin the current is no longer enough and conduction blocks reversibly."),
   L("Миелинът не се разрушава и възстановява за минути.","Myelin is not destroyed and rebuilt within minutes."),
   L("Помпата работи по-бързо при по-висока температура.","The pump works faster at a higher temperature."),
   L("Проблемът е в провеждането по зрителния нерв, не в ретината.","The problem is conduction in the optic nerve, not the retina.")],
  expl:L("Феномен на Uhthoff. В модела същото огнище провежда при 37 °C (1,75 m/s) и блокира при 39 °C, докато здравото влакно при 39 °C е по-бързо.","Uhthoff's phenomenon. In the model the same lesion conducts at 37 °C (1.75 m/s) and blocks at 39 °C, whereas a healthy fibre at 39 °C is faster.")},
 {q:L("Мъж на 28 г., седмица след гастроентерит: възходяща слабост, липсват рефлекси, скорост на n. medianus 22 m/s (норма над 50). Защо е забавена?","A 28-year-old man, one week after gastroenteritis: ascending weakness, absent reflexes, median nerve velocity 22 m/s (normal above 50). Why is it slowed?"),
  opts:[L("Антитела блокират ацетилхолиновите рецептори","Antibodies block the acetylcholine receptors"),L("Загинали са олигодендроцити","Oligodendrocytes have died"),L("Токсин спира освобождаването на ацетилхолин","A toxin stops acetylcholine release"),L("Токът изтича през оголените интернодии","Current leaks through the bare internodes")],a:3,lvl:"A",stg:4,
  why:[L("Това е миастения гравис; скоростта на провеждане по нерва е нормална.","That is myasthenia gravis; nerve conduction velocity is normal."),
   L("Олигодендроцитите са в ЦНС; тук е засегнат периферен нерв.","Oligodendrocytes are in the CNS; here a peripheral nerve is affected."),
   L("Това е ботулизъм; нервът провежда нормално.","That is botulism; the nerve conducts normally."),
   L("Без миелин капацитетът и изтичането растат, следващият възел се зарежда бавно или изобщо не стига прага.","Without myelin, capacitance and leak rise, so the next node charges slowly or never reaches threshold.")],
  expl:L("Синдром на Гилен–Баре: имунна атака срещу миелина на Швановите клетки. В модела оголване на 3 интернодия сваля скоростта от 4,2 на 2,3 m/s; при увредени възли има блок.","Guillain–Barré syndrome: immune attack on Schwann-cell myelin. In the model, baring 3 internodes lowers velocity from 4.2 to 2.3 m/s; with damaged nodes there is block.")},
 {q:L("След лидокаин около нерв болката изчезва, но пациентът още усеща допир и движи пръстите. Защо?","After lidocaine around a nerve the pain is gone, but the patient still feels touch and moves the fingers. Why?"),
  opts:[L("Лидокаинът действа само на рецепторите за болка в кожата","Lidocaine acts only on the pain receptors in the skin"),L("Тънките влакна (Aδ, C) се блокират преди дебелите","Thin fibres (Aδ, C) are blocked before thick ones"),L("Дебелите влакна нямат Na⁺ канали","Thick fibres have no Na⁺ channels"),L("Миелинът разгражда лидокаина","Myelin breaks down lidocaine")],a:1,lvl:"A",stg:3,
  why:[L("Той блокира Na⁺ каналите на аксона, не рецепторите.","It blocks axonal Na⁺ channels, not receptors."),
   L("При тънките влакна по-къс участък стига за блок; дебелите Aβ и Aα отпадат по-късно.","In thin fibres a shorter stretch is enough for block; thick Aβ and Aα fail later."),
   L("Всички аксони провеждат с Na⁺ канали.","All axons conduct with Na⁺ channels."),
   L("Миелинът не метаболизира лекарства; анестетикът стига до възлите.","Myelin does not metabolise drugs; the anaesthetic reaches the nodes.")],
  expl:L("Ganong гл. 4: към локални анестетици най-чувствителни са C влакната, към притискане — A. В модела 10 % останали Na⁺ канали дават блок, 60 % само забавят.","Ganong ch. 4: C fibres are most sensitive to local anaesthetics, A fibres to pressure. In the model 10 % remaining Na⁺ channels give block, 60 % only slow conduction.")},
 {q:L("При изследване на нерв в студена ръка (кожа 27 °C) латентността е удължена, а нервът е здрав. Причината:","In a nerve study on a cold hand (skin 27 °C) the latency is prolonged although the nerve is healthy. The reason:"),
  opts:[L("Миелинът се втвърдява и пропуска ток","Myelin stiffens and leaks current"),L("Na⁺ градиентът изчезва","The Na⁺ gradient disappears"),L("Аксонът се свива и съпротивлението расте","The axon shrinks and resistance rises"),L("Вратите на каналите се отварят по-бавно","The channel gates open more slowly")],a:3,lvl:"A",stg:5,
  why:[L("Изолацията на миелина не се губи при 27 °C.","Myelin insulation is not lost at 27 °C."),
   L("Градиентите се пазят; един АП мести нищожна част от йоните.","The gradients persist; one AP moves a negligible share of the ions."),
   L("Диаметърът на аксона не се променя забележимо.","Axon diameter does not change noticeably."),
   L("Кинетиката на вратите има Q10 ≈ 3: всеки възел стига прага по-късно.","Gate kinetics have Q10 ≈ 3: each node reaches threshold later.")],
  expl:L("HH 1952: Q10 = 3. В модела при 27 °C скоростта пада от 4,2 на 2,8 m/s, а времето до края расте от 5,3 на 11,5 ms. Затова ръката се затопля преди изследване.","HH 1952: Q10 = 3. In the model at 27 °C velocity falls from 4.2 to 2.8 m/s and arrival time rises from 5.3 to 11.5 ms. That is why the hand is warmed before testing.")},
 {q:L("Скачащото провеждане пести енергия, защото:","Saltatory conduction saves energy because:"),
  opts:[L("Na⁺/K⁺ помпата не е нужна","the Na⁺/K⁺ pump is not needed"),L("АП е с по-малка амплитуда","the AP has a smaller amplitude"),L("йоните преминават само във възлите","ions cross only at the nodes"),L("под миелина има запас от ATP за възлите","there is an ATP store under myelin for the nodes")],a:2,lvl:"U",stg:5,
  why:[L("Помпата остава нужна, за да върне йоните във възлите.","The pump is still needed to return the ions at the nodes."),
   L("Амплитудата във възела е пълна (в модела +45 mV).","The amplitude at the node is full (+45 mV in the model)."),
   L("По-малко Na⁺ влиза и K⁺ излиза на метър аксон, затова помпата има по-малко работа.","Less Na⁺ enters and K⁺ leaves per metre of axon, so the pump has less work."),
   L("Миелинът не е енергиен склад.","Myelin is not an energy store.")],
  expl:L("Guyton гл. 5: скачащото провеждане намалява загубата на йони около 100 пъти и така разхода на ATP за помпата.","Guyton ch. 5: saltatory conduction reduces ion loss about 100-fold and with it the ATP used by the pump.")},
];
const EXP=[
 {q:L("Подай подпрагов стимул (15 µA/cm²) в сомата. Какво стига до началния сегмент?","Give a subthreshold stimulus (15 µA/cm²) to the soma. What reaches the initial segment?"),
  opts:[L("По-слаб АП","A weaker AP"),L("Малка деполяризация, която затихва; АП няма","A small depolarisation that decays; no AP"),L("АП само в дендритите","An AP only in the dendrites")],a:1,set:{"amp": 15, "site": "soma"},
  expl:L("Сомата стига ≈ −56 mV, началният сегмент само ≈ −63 mV, краят на аксона остава на −65 mV. Локалният потенциал е градуиран и затихва с разстоянието.","The soma reaches ≈ −56 mV, the initial segment only ≈ −63 mV, the axon end stays at −65 mV. A local potential is graded and decays with distance.")},
 {q:L("Стимулирай в средата на аксона. Накъде тръгва АП?","Stimulate the middle of the axon. Which way does the AP go?"),
  opts:[L("Само към окончанията","Only to the terminals"),L("В двете посоки","In both directions"),L("Само към сомата","Only to the soma")],a:1,set:{"site": "mid", "amp": 40},
  expl:L("От двете страни мембраната е в покой, затова АП тръгва и към окончанията (+42 mV), и към сомата (+36 mV), за ≈10 ms. В тялото АП започва от началния сегмент и зад него мембраната е рефрактерна.","The membrane is at rest on both sides, so the AP travels to the terminals (+42 mV) and to the soma (+36 mV), in ≈10 ms. In the body the AP starts at the initial segment and the membrane behind it is refractory.")},
 {q:L("Включи миелина. Колко по-бързо АП стига края на аксона?","Switch on myelin. How much sooner does the AP reach the axon end?"),
  opts:[L("Не се променя","No change"),L("Около 3 пъти по-бързо (5,3 срещу 16,9 ms)","About 3 times sooner (5.3 versus 16.9 ms)"),L("Около 100 пъти по-бързо","About 100 times sooner")],a:1,set:{"myelin": 1, "site": "soma", "amp": 40},
  expl:L("С миелин АП стига края за 5,3 ms вместо за 16,9 ms; скоростта по аксона е 5 пъти по-голяма (33,4 срещу 6,7 сегм./ms). Постави сондата в интернодий: там няма канали, Vm се мени пасивно.","With myelin the AP reaches the end in 5.3 ms instead of 16.9 ms; velocity along the axon is 5 times higher (33.4 versus 6.7 seg/ms). Put the probe in an internode: there are no channels, Vm changes passively.")},
 {q:L("Блокирай 90 % от Na⁺ каналите (локален анестетик). Какво става?","Block 90 % of the Na⁺ channels (local anaesthetic). What happens?"),
  opts:[L("АП стига със закъснение","The AP arrives late"),L("Няма АП; остава локален отговор","No AP; a local response remains"),L("АП става по-голям","The AP gets bigger")],a:1,set:{"na": 0.1, "myelin": 0, "site": "soma", "amp": 40},
  expl:L("С 10 % канали сомата стига само ≈ −47 mV и АП не възниква. Върни каналите на 60 %: АП минава, но по-бавно (5,7 вместо 6,7 сегм./ms) и с по-нисък връх (+36 mV). При 50 % вече няма АП.","With 10 % of the channels the soma reaches only ≈ −47 mV and no AP arises. Set the channels to 60 %: the AP passes, but more slowly (5.7 instead of 6.7 seg/ms) and with a lower peak (+36 mV). At 50 % there is no AP any more.")},
];
const gl=[
 {t:L("Начален сегмент","Initial segment"),re:"начал[а-я]* сегмент[а-я]*|аксонн[а-я]* хълмче[а-я]*",d:L("Първите 20–50 µm на аксона след хълмчето. Тук Na⁺ каналите са ≈7 пъти по-нагъсто и прагът е най-нисък (≈ −45 mV), затова тук възниква АП.","The first 20–50 µm of the axon after the hillock. Na⁺ channels are ≈7 times denser here and the threshold is lowest (≈ −45 mV), so the AP arises here.")},
 {t:L("Локален потенциал","Local potential"),re:"локал[а-я]* потенциал[а-я]*|електротоничн[а-я]*",d:L("Градуирана промяна на Vm (напр. EPSP), която се разпространява пасивно, затихва с разстоянието и се сумира.","A graded change in Vm (e.g. an EPSP) that spreads passively, decays with distance and summates.")},
 {t:L("Сумация","Summation"),re:"сумаци[а-я]*",d:L("Събиране на EPSP от много синапси едновременно (пространствена) или от един синапс в бърза последователност (времева).","Addition of EPSPs from many synapses at once (spatial) or from one synapse in rapid succession (temporal).")},
 {t:L("Миелин","Myelin"),re:"миелин[а-я]*",d:L("Многослойна мембранна обвивка от Шванови клетки (периферия) или олигодендроцити (ЦНС). Намалява изтичането ≈5000 пъти и капацитета ≈50 пъти.","A multilayered membrane sheath from Schwann cells (periphery) or oligodendrocytes (CNS). It reduces leak ≈5000-fold and capacitance ≈50-fold.")},
 {t:L("Възел на Ранвие","Node of Ranvier"),re:"въз[а-я]* на Ранвие|прищъп[а-я]*",d:L("Оголен участък от 2–3 µm между две миелинови обвивки, на всеки 1–3 mm. Тук са събрани Na⁺ каналите.","A bare 2–3 µm gap between two myelin sheaths, every 1–3 mm. Na⁺ channels are clustered here.")},
 {t:L("Скачащо провеждане","Saltatory conduction"),re:"скачащ[а-я]* провеждане|салтаторн[а-я]*",d:L("АП възниква само във възлите и „скача“ от възел на възел: 5–50 пъти по-бързо и с ≈100 пъти по-малка загуба на йони.","The AP arises only at the nodes and “jumps” from node to node: 5–50 times faster and with ≈100 times less ion loss.")},
 {t:L("Демиелинизация","Demyelination"),re:"демиелинизаци[а-я]*",d:L("Загуба на миелин (множествена склероза в ЦНС, синдром на Гилен–Баре в периферията). Провеждането се забавя или блокира.","Loss of myelin (multiple sclerosis in the CNS, Guillain–Barré syndrome in the periphery). Conduction slows or blocks.")},
 {t:L("Феномен на Uhthoff","Uhthoff's phenomenon"),re:"Uhthoff|Утхоф[а-я]*",d:L("Преходно влошаване на симптомите при множествена склероза при затопляне: по-краткият АП не преминава оголения участък.","Transient worsening of multiple sclerosis symptoms with warming: the shorter AP fails to cross the bare segment.")},
 {t:L("Резерв на провеждането","Safety factor"),re:"резерв[а-я]* на провеждането|фактор[а-я]* на сигурност",d:L("Колко пъти токът от един възел надвишава нужния за прага на следващия. Нормално е няколко пъти; при демиелинизация клони към 1.","How many times the current from one node exceeds that needed to bring the next to threshold. Normally several-fold; in demyelination it approaches 1.")},
 {t:L("Влакна A, B и C","A, B and C fibres"),re:"влакна (тип )?[ABC]\\b|A[αβγδ]",d:L("Класификация по диаметър и скорост: Aα 12–20 µm, 70–120 m/s; Aδ 2–5 µm, 12–30 m/s; B под 3 µm, 3–15 m/s; C 0,4–1,2 µm, 0,5–2 m/s (без миелин).","Classification by diameter and velocity: Aα 12–20 µm, 70–120 m/s; Aδ 2–5 µm, 12–30 m/s; B under 3 µm, 3–15 m/s; C 0.4–1.2 µm, 0.5–2 m/s (unmyelinated).")},
];
/*GEN:END*/

// ---------- ПРЕСЕТИ (spec.presets) ----------
const NORM={myelin:0,na:1,amp:40,site:"soma"};
const PRE=[
 {key:"norm",label:L("Норма","Normal"),set:NORM,info:L("Здраво влакно при 37 °C. Гол аксон: 0,84 m/s, АП стига края за около 17 ms. С бутона „Миелин“: 4,2 m/s и около 5,3 ms.","Healthy fibre at 37 °C. Bare axon: 0.84 m/s, the AP reaches the end in about 17 ms. With the “Myelin” button: 4.2 m/s and about 5.3 ms.")},
 {key:"ms",label:L("Множествена склероза","Multiple sclerosis"),set:{myelin:1,demyN:3,demyNa:0.3,T:37,amp:40,site:"soma"},info:L("Три оголени интернодия от сегмент 25 нататък. Провежда, но бавно: 1,75 вместо 4,2 m/s; пристига за 9,0 вместо 5,3 ms.","Three bared internodes from segment 25 onwards. It conducts, but slowly: 1.75 instead of 4.2 m/s; it arrives in 9.0 instead of 5.3 ms.")},
 {key:"uhthoff",label:L("МС при 39 °C (Uhthoff)","MS at 39 °C (Uhthoff)"),set:{myelin:1,demyN:3,demyNa:0.3,T:39,amp:40,site:"soma"},info:L("Същото огнище, +2 °C: АП възниква в началния сегмент, но спира в огнището. Здравото влакно при 39 °C е по-бързо (4,5 m/s).","The same lesion, +2 °C: the AP arises in the initial segment but stops in the lesion. A healthy fibre at 39 °C is faster (4.5 m/s).")},
 {key:"gbs",label:L("Синдром на Гилен–Баре","Guillain–Barré syndrome"),set:{myelin:1,demyN:3,demyNa:0.1,T:37,amp:40,site:"soma"},info:L("Тежка остра демиелинизация: блок на провеждането. АП не стига края на аксона.","Severe acute demyelination: conduction block. The AP does not reach the end of the axon.")},
 {key:"lido",label:L("Локален анестетик","Local anaesthetic"),set:{myelin:0,na:0.1,amp:40,site:"soma"},info:L("90 % от Na⁺ каналите са блокирани: няма АП, остава локален отговор.","90 % of the Na⁺ channels are blocked: no AP, only a local response remains.")},
 {key:"cold",label:L("Студ (27 °C)","Cold (27 °C)"),set:{myelin:1,T:27,amp:40,site:"soma"},info:L("Вратите са 3 пъти по-бавни: 2,8 вместо 4,2 m/s.","The gates are 3 times slower: 2.8 instead of 4.2 m/s.")}
];
const extras=set=>{const p=M.params0();["T","demyN","demyNa","demyDeg"].forEach(k=>{if(set&&set[k]!=null)p[k]=set[k]});return p};

// ---------- ИЗГЛЕД: старият viewNeuron3D + карта „Пресети“ ----------
function view(main){
  S.p=M.params0();S.pre="norm";
  if(!OLDV)return;
  OLDV(main);
  const ctl=main.querySelector("#ctl"),ap=window.__n3dApply;
  if(!ctl||typeof ap!=="function")return;
  const card=document.createElement("div");card.className="card";
  card.innerHTML=`<h3 style="margin:0 0 8px">${T_(L("Пресети","Presets"))}</h3>
   <div class="btns" style="gap:8px;flex-wrap:wrap">${PRE.map(q=>`<button class="b" data-pre="${q.key}" style="min-height:44px">${T_(q.label)}</button>`).join("")}</div>
   <div class="note" id="n3dPre" style="margin-top:10px"></div>`;
  (ctl.parentNode&&ctl.parentNode.classList.contains("grid2")?ctl.parentNode:ctl).insertAdjacentElement("afterend",card);
  const note=card.querySelector("#n3dPre");
  const mark=()=>{card.querySelectorAll("[data-pre]").forEach(b=>{const on=b.dataset.pre===S.pre;b.classList.toggle("primary",on);b.setAttribute("aria-pressed",on?"true":"false")});
    const q=PRE.find(x=>x.key===S.pre);
    note.innerHTML=q?"<b>"+T_(q.label)+".</b> "+T_(q.info):T_(L("Собствени настройки: здраво влакно при 37 °C, без огнище.","Custom settings: a healthy fibre at 37 °C, no lesion."))};
  const go=q=>{S.p=Object.assign(extras(q.set),{myelin:q.set.myelin?1:0,na:q.set.na!=null?q.set.na:1,amp:q.set.amp,site:q.set.site||"soma"});S.pre=q.key;mark();
    ap({amp:q.set.amp,na:q.set.na,site:q.set.site,myelin:q.set.myelin})};
  card.querySelectorAll("[data-pre]").forEach(b=>b.onclick=()=>go(PRE.find(x=>x.key===b.dataset.pre)));
  // „Нулирай“ връща и разширенията
  const rst=main.querySelector("#rst");
  if(rst){const o=rst.onclick;rst.onclick=function(e){S.p=M.params0();S.pre="norm";mark();if(o)o.call(this,e)}}
  // експериментите задават плосък set върху здраво влакно (без огнище, 37 °C)
  const ex=main.querySelector("#ex");
  if(ex&&typeof experiments==="function"&&typeof EXP_N3D!=="undefined"){ex.innerHTML="";
    experiments(ex,EXP_N3D,"n3d",set=>{S.p=M.params0();S.pre=null;mark();ap(set||{})})}
  mark();
  (window.__cleanups=window.__cleanups||[]).push(()=>{S.p=M.params0();S.pre="norm";if(window.__n3dApply===ap){try{delete window.__n3dApply}catch(e){window.__n3dApply=undefined}}});
}

// ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
const li=a=>"<ul>"+a.map(x=>`<li>${x}</li>`).join("")+"</ul>";
const fig=n=>{try{return typeof BF!=="undefined"&&BF[n]?BF[n]():undefined}catch(e){return undefined}};
const book={
 title:L("Невронът: устройство и провеждане на импулса","The neuron: structure and impulse conduction"),
 lead:L("Невронът получава сигнали по дендритите и сомата, сумира ги и ако прагът в началния сегмент бъде достигнат, изпраща акционен потенциал по аксона до окончанията си. Миелинът прави провеждането бързо и икономично, а загубата му го забавя или спира.","The neuron receives signals on its dendrites and soma, sums them and, if threshold is reached in the initial segment, sends an action potential along the axon to its terminals. Myelin makes conduction fast and economical, and its loss slows or stops it."),
 adv:L("3D неврон с Hodgkin–Huxley по аксона, миелин, температура и демиелинизирано огнище · Guyton & Hall, 14 изд., гл. 5, 46 и 47; Boron & Boulpaep, гл. 7; Ganong, гл. 4; Hodgkin и Huxley, 1952; Hursh, 1939","3D neuron with Hodgkin–Huxley along the axon, myelin, temperature and a demyelinated lesion · Guyton & Hall, 14th ed., ch. 5, 46 and 47; Boron & Boulpaep, ch. 7; Ganong, ch. 4; Hodgkin and Huxley, 1952; Hursh, 1939"),
 secs:[
  {h:L("Цел","Goal"),html:"<p>"+L("Да свържеш частите на неврона с ролята им: дендритите и сомата приемат, началният сегмент решава, аксонът провежда, бутоните предават. Да обясниш защо локалният потенциал затихва, а акционният не, как миелинът ускорява провеждането и защо демиелинизацията, локалните анестетици и температурата го променят.","To link the parts of the neuron to their roles: the dendrites and soma receive, the initial segment decides, the axon conducts, the boutons transmit. To explain why a local potential decays while an action potential does not, how myelin speeds conduction, and why demyelination, local anaesthetics and temperature change it.")+"</p>"},
  {h:L("Норма","Normal values"),fig:fig("neur"),cap:L("Опростена схема на моторен неврон с миелинизиран аксон.","Simplified diagram of a motor neuron with a myelinated axon."),html:li([
   L("Сома на моторен неврон (Guyton, гл. 46): покой ≈ −65 mV. Прагът в началния сегмент е ≈ −45 mV, т.е. нужна е деполяризация от около +20 mV.","Motor neuron soma (Guyton, ch. 46): resting potential ≈ −65 mV. The threshold in the initial segment is ≈ −45 mV, so a depolarisation of about +20 mV is needed."),
   L("Началният сегмент има около 7 пъти повече волтаж-зависими Na⁺ канали от сомата и затова най-нисък праг.","The initial segment has about 7 times more voltage-gated Na⁺ channels than the soma and therefore the lowest threshold."),
   L("Един синаптичен бутон дава възбуден постсинаптичен потенциал от 0,5–1 mV. За АП са нужни 40–80 едновременно активни бутона.","One synaptic bouton gives an excitatory postsynaptic potential of 0.5–1 mV. An AP needs 40–80 boutons active at the same time."),
   L("Миелинът намалява йонния поток през мембраната ≈ 5000 пъти и капацитета ≈ 50 пъти. Възлите на Ранвие са през 1–3 mm.","Myelin reduces ion flow across the membrane ≈ 5000-fold and the capacitance ≈ 50-fold. The nodes of Ranvier lie 1–3 mm apart."),
   L("Скорост на провеждане: от 0,5 m/s в тънките немиелинизирани влакна C до 120 m/s в дебелите миелинизирани Aα. Диаметър на влакната: 0,5–20 µm.","Conduction velocity: from 0.5 m/s in thin unmyelinated C fibres to 120 m/s in thick myelinated Aα fibres. Fibre diameter: 0.5–20 µm."),
   L("В модела (тънко влакно, 1 сегмент = 0,125 mm): гол аксон 0,84 m/s, с миелин 4,2 m/s, т.е. 5 пъти по-бързо. Прагът на стимула в сомата е между 25 и 27 µA/cm² за 1 ms.","In the model (a thin fibre, 1 segment = 0.125 mm): bare axon 0.84 m/s, with myelin 4.2 m/s, i.e. 5 times faster. The stimulus threshold in the soma lies between 25 and 27 µA/cm² for 1 ms.")])},
  {h:L("Механизъм","Mechanism"),fig:fig("graded"),cap:L("Локалните потенциали се степенуват според стимула и затихват с разстоянието; акционният потенциал е еднакъв по амплитуда и се провежда без затихване.","Local potentials are graded with the stimulus and decay with distance; the action potential has a constant amplitude and is conducted without decrement."),html:li([
   L("<b>Локален потенциал.</b> Синаптичните потенциали в дендритите и сомата са градуирани, затихват с разстоянието и се сумират. Не са „всичко или нищо“.","<b>Local potential.</b> Synaptic potentials in the dendrites and soma are graded, decay with distance and summate. They are not “all or none”."),
   L("<b>Начален сегмент.</b> Ако сумираната деполяризация тук стигне прага, възниква АП. При подпрагов стимул до него стига само затихнал локален отговор.","<b>Initial segment.</b> If the summed depolarisation reaches threshold here, an AP arises. With a subthreshold stimulus only a decayed local response arrives."),
   L("<b>Локални токове.</b> Деполяризираният участък е положителен отвътре. Зарядите текат по аксона и деполяризират съседната мембрана до прага, където възниква нов АП.","<b>Local currents.</b> The depolarised region is positive inside. Charge flows along the axon and depolarises the neighbouring membrane to threshold, where a new AP arises."),
   L("<b>Посока.</b> Изкуствено възбуден в средата аксон провежда в двете посоки. В тялото АП тръгва от началния сегмент и върви само напред, защото мембраната зад него е рефрактерна.","<b>Direction.</b> An axon stimulated artificially in the middle conducts in both directions. In the body the AP starts at the initial segment and travels only forwards because the membrane behind it is refractory."),
   L("<b>Скачащо провеждане.</b> Под миелина почти няма канали и токът минава пасивно до следващия възел. АП възниква само във възлите: провеждането е 5–50 пъти по-бързо и губи ≈ 100 пъти по-малко йони.","<b>Saltatory conduction.</b> Under the myelin there are almost no channels and the current passes passively to the next node. The AP arises only at the nodes: conduction is 5–50 times faster and loses ≈ 100 times fewer ions."),
   L("<b>Всичко или нищо.</b> По-силният надпрагов стимул не дава по-висок или по-бърз АП. В модела върхът и скоростта при 27 и при 60 µA/cm² са еднакви.","<b>All or none.</b> A stronger suprathreshold stimulus does not give a taller or faster AP. In the model the peak and the velocity are the same at 27 and at 60 µA/cm².")])},
  {h:L("Регулация","Regulation"),fig:fig("salt"),cap:L("Горе: непрекъснато провеждане. Долу: скачащо провеждане от възел до възел.","Top: continuous conduction. Bottom: saltatory conduction from node to node."),html:li([
   L("<b>Сумация.</b> Пространствена: много синапси едновременно. Времева: един синапс с висока честота. Инхибиторните синапси отдалечават сомата от прага.","<b>Summation.</b> Spatial: many synapses at once. Temporal: one synapse at high frequency. Inhibitory synapses move the soma away from threshold."),
   L("<b>Диаметър.</b> Скоростта расте пропорционално на диаметъра при миелинизираните влакна (≈ 6 m/s на µm) и на корен квадратен от диаметъра при немиелинизираните.","<b>Diameter.</b> Velocity rises in proportion to diameter in myelinated fibres (≈ 6 m/s per µm) and to the square root of diameter in unmyelinated ones."),
   L("<b>Миелин.</b> Шванови клетки в периферните нерви, олигодендроцити в ЦНС. Малкият капацитет на интернодия се зарежда бързо, затова възелът стига прага по-рано.","<b>Myelin.</b> Schwann cells in peripheral nerves, oligodendrocytes in the CNS. The small capacitance of the internode charges quickly, so the node reaches threshold sooner."),
   L("<b>Температура.</b> Вратите на каналите се ускоряват ≈ 3 пъти на 10 °C (Q10 = 3). В модела здравото миелинизирано влакно провежда с 2,8 m/s при 27 °C, 4,2 m/s при 37 °C и 4,5 m/s при 39 °C.","<b>Temperature.</b> Channel gating speeds up ≈ 3-fold per 10 °C (Q10 = 3). In the model a healthy myelinated fibre conducts at 2.8 m/s at 27 °C, 4.2 m/s at 37 °C and 4.5 m/s at 39 °C."),
   L("<b>Резерв на провеждането.</b> Здравият възел получава няколко пъти повече ток, отколкото му трябва за прага. Този запас пази провеждането при малки промени.","<b>Safety factor of conduction.</b> A healthy node receives several times more current than it needs to reach threshold. This margin protects conduction against small changes.")])},
  {h:L("Клиника","Clinical"),html:li([
   L("<b>Множествена склероза</b> (демиелинизация в ЦНС). Оголеният интернодий има голям капацитет и теч, токът се губи и резервът пада. В модела: 1,75 вместо 4,2 m/s.","<b>Multiple sclerosis</b> (demyelination in the CNS). The bared internode has a large capacitance and leak, current is lost and the safety factor falls. In the model: 1.75 instead of 4.2 m/s."),
   L("<b>Феномен на Uhthoff.</b> При затопляне (треска, гореща баня, усилие) симптомите на МС се влошават. По-бързата инактивация скъсява АП, токът не стига за следващия възел и провеждането в огнището спира.","<b>Uhthoff phenomenon.</b> On warming (fever, a hot bath, exertion) MS symptoms worsen. Faster inactivation shortens the AP, the current is not enough for the next node and conduction stops in the lesion."),
   L("<b>Синдром на Гилен–Баре</b> (остра демиелинизация на периферните нерви): блок на провеждането, възходяща слабост и отпаднали рефлекси.","<b>Guillain–Barré syndrome</b> (acute demyelination of peripheral nerves): conduction block, ascending weakness and absent reflexes."),
   L("<b>Локални анестетици</b> (лидокаин) блокират Na⁺ каналите. При 10 % останали канали няма АП, остава само локален отговор. Първи отпадат тънките влакна C (болка).","<b>Local anaesthetics</b> (lidocaine) block the Na⁺ channels. With 10 % of the channels left there is no AP, only a local response. Thin C fibres (pain) fail first."),
   L("<b>Притискане на нерв</b> засяга първо дебелите влакна A: изтръпване и слабост при запазена болка.","<b>Nerve compression</b> affects the thick A fibres first: numbness and weakness with preserved pain."),
   L("<b>Студ.</b> Охлаждането забавя вратите и скоростта на провеждане пада. Затова при изследване на нервната проводимост крайникът се затопля.","<b>Cold.</b> Cooling slows the gates and conduction velocity falls. That is why the limb is warmed for nerve conduction studies."),
   L("<b>Граници на модела.</b> Влакното е тънко и не достига 70–120 m/s на Aα, защото диаметърът и дължината на интернодия не се променят. Намалените Na⁺ канали във възлите на огнището са учебен параметър.","<b>Limits of the model.</b> The fibre is thin and does not reach the 70–120 m/s of Aα because the diameter and internode length do not change. The reduced Na⁺ channels at the nodes of the lesion are a teaching parameter.")])}
 ],
 key:[
  L("<b>Роли:</b> дендритите и сомата приемат, началният сегмент решава (7 пъти повече Na⁺ канали, праг ≈ −45 mV), аксонът провежда, бутоните предават.","<b>Roles:</b> the dendrites and soma receive, the initial segment decides (7 times more Na⁺ channels, threshold ≈ −45 mV), the axon conducts, the boutons transmit."),
  L("<b>Локален срещу акционен:</b> локалният потенциал е градуиран, затихва и се сумира. АП е „всичко или нищо“ и не затихва.","<b>Local versus action:</b> a local potential is graded, decays and summates. An AP is “all or none” and does not decay."),
  L("<b>Миелин:</b> АП само във възлите, 5–50 пъти по-бързо и ≈ 100 пъти по-икономично.","<b>Myelin:</b> APs only at the nodes, 5–50 times faster and ≈ 100 times more economical."),
  L("<b>Скорост:</b> расте с диаметъра и миелина, от 0,5 m/s (C) до 120 m/s (Aα). Студът я намалява.","<b>Velocity:</b> rises with diameter and myelin, from 0.5 m/s (C) to 120 m/s (Aα). Cold reduces it."),
  L("<b>Демиелинизация:</b> резервът пада, провеждането се забавя или спира. Затоплянето влошава блока (Uhthoff).","<b>Demyelination:</b> the safety factor falls, conduction slows or stops. Warming worsens the block (Uhthoff).")
 ]
};

// експериментите от spec заменят старите на място (EXP_N3D се чете по препратка от статистиките); старите отговори се чистят веднъж
try{if(typeof EXP_N3D!=="undefined"&&typeof EXP!=="undefined"){EXP_N3D.splice(0,EXP_N3D.length,...EXP);
  if(typeof store!=="undefined"&&!store.get("exp_n3d_v2",0)){store.set("exp_n3d",{});store.set("exp_n3d_v2",1)}}}catch(e){console.error(e)}
// EN за текстовете на стария изглед (легендите са с новите цветове, затова ключовете са нови)
Object.assign(EN,{
"<i class=\"box\" style=\"background:#ff4d6d\"></i>деполяризация / АП": "<i class=\"box\" style=\"background:#ff4d6d\"></i>depolarization / AP",
"<i class=\"dot\" style=\"background:#f76707\"></i>Na⁺ (влиза във възлите)": "<i class=\"dot\" style=\"background:#f76707\"></i>Na⁺ (enters at the nodes)",
"<i class=\"box\" style=\"background:#6741d9\"></i>рефрактерен участък": "<i class=\"box\" style=\"background:#6741d9\"></i>refractory region",
"<i class=\"box\" style=\"background:#d8cdd3\"></i>миелин (Шванови клетки / олигодендроцити)": "<i class=\"box\" style=\"background:#d8cdd3\"></i>myelin (Schwann cells / oligodendrocytes)",
"<i style=\"background:#1D1D1F\"></i>сома": "<i style=\"background:#1D1D1F\"></i>soma",
"<i style=\"background:#C8102E\"></i>сонда": "<i style=\"background:#C8102E\"></i>probe",
"<i style=\"background:#d9480f;height:10px\"></i>Na⁺ канал (m порта + h топче)": "<i style=\"background:#d9480f;height:10px\"></i>Na⁺ channel (m gate + h ball)",
"<i style=\"background:#5f3dc4;height:10px\"></i>K⁺ канал (n порта)": "<i style=\"background:#5f3dc4;height:10px\"></i>K⁺ channel (n gate)",
"<i style=\"background:#339af0;height:10px\"></i>Na⁺/K⁺ ATP-аза": "<i style=\"background:#339af0;height:10px\"></i>Na⁺/K⁺-ATPase",
"<i class=\"dot\" style=\"background:#d8cdd3\"></i>миелин": "<i class=\"dot\" style=\"background:#d8cdd3\"></i>myelin",
"<i class=\"dot\" style=\"background:#f76707\"></i>Na⁺ канали (прищъп на Ранвие)": "<i class=\"dot\" style=\"background:#f76707\"></i>Na⁺ channels (node of Ranvier)",
"<i class=\"dot\" style=\"background:#ff4d6d\"></i>импулс": "<i class=\"dot\" style=\"background:#ff4d6d\"></i>impulse",
"<i class=\"dot\" style=\"background:#ffa8a8\"></i>локален ток": "<i class=\"dot\" style=\"background:#ffa8a8\"></i>local current",
"Мултиполярен (моторен) неврон: дендрити с шипчета, сома, аксонно хълмче, аксон с колатерала и крайни разклонения с пресинаптични бутони. С бутона „Миелин“ аксонът се обвива от Шванови клетки и остават възлите на Ранвие. Аксонът е разделен на 100 сегмента, всеки със собствени Na⁺ и K⁺ канали по модела на Hodgkin–Huxley. Цветът на мембраната показва потенциала: в покой тя е с цвета на тъканта, при деполяризация порозовява и почервенява. Долу е увеличен участък от мембраната на мястото на сондата. Върти с пръст, увеличавай с два пръста.": "A multipolar (motor) neuron: dendrites with spines, soma, axon hillock, an axon with a collateral and terminal branches with presynaptic boutons. The “Myelin” button wraps the axon in Schwann cells and leaves the nodes of Ranvier. The axon is divided into 100 segments, each with its own Na⁺ and K⁺ channels following the Hodgkin–Huxley model. The membrane colour shows the potential: at rest it has the colour of the tissue; with depolarization it turns pink and then red. Below is a magnified patch of membrane at the probe position. Rotate with a finger, zoom with two fingers.",
"3D неврон: провеждане и йонни канали — PhysioNova": "3D neuron: conduction and ion channels — PhysioNova",
"<b>Покой:</b> повечето канали са затворени, а h портите са готови (отворени). Потенциалът се определя главно от K⁺ каналите на изтичане.": "<b>Rest:</b> most channels are closed and the h gates are ready (open). The potential is set mainly by the K⁺ leak channels.",
"Vₘ в дендрита: <b>-# mV</b>": "Dendrite Vₘ: <b>-# mV</b>",
"Vₘ в дендрита: <b># mV</b>": "Dendrite Vₘ: <b># mV</b>",
"<b>Локална деполяризация:</b> мембраната се приближава към прага. Ако го достигне, ще възникне АП.": "<b>Local depolarization:</b> the membrane approaches threshold. If it reaches it, an AP will arise.",
"<b>Деполяризация:</b> m портите на Na⁺ каналите се отварят и Na⁺ нахлува навътре. Колкото повече се деполяризира мембраната, толкова повече канали се отварят (положителна обратна връзка).": "<b>Depolarization:</b> the m gates of the Na⁺ channels open and Na⁺ rushes in. The more the membrane depolarizes, the more channels open (positive feedback).",
"<b>Реполяризация:</b> топчето h запушва Na⁺ каналите (инактивация), а K⁺ каналите са отворени и K⁺ излиза. Това е абсолютен, после относителен рефрактерен период.": "<b>Repolarization:</b> the h ball plugs the Na⁺ channels (inactivation) while the K⁺ channels are open and K⁺ leaves. This is the absolute, then the relative refractory period.",
"<b>Следхиперполяризация:</b> K⁺ каналите се затварят бавно и V е близо до E<sub>K</sub>. Възстановява се и инактивацията (h ↑).": "<b>After-hyperpolarization:</b> the K⁺ channels close slowly and V is close to E<sub>K</sub>. Inactivation recovers too (h ↑)."
});
// заглавието на раздела: i18n.js помни липсващия превод отпреди зареждането на този файл, затова тук се поправя пряко (като в ap.js)
{const TT="3D неврон: провеждане и йонни канали — PhysioNova",fix=()=>{if(document.title===TT&&T_(book.title)!==book.title)document.title=EN[TT]};
 try{const te=document.querySelector("title");if(te&&window.MutationObserver)new MutationObserver(fix).observe(te,{childList:true,characterData:true,subtree:true});fix()}catch(e){}}
zRegister(ID,{name:L("3D неврон: провеждане","3D neuron: conduction"),view,book,tests,gl,en:EN});
})();
