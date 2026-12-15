/* ===== chemsyn: Химичен синапс в ЦНС — хибридно надграждане (модел, урок, тест, речник, EN, пресети) =====
   Спецификация: design/topics/chemsyn/spec.json. Модел: design/topics/chemsyn/model-ref.js (буквално).
   Старият изглед viewChemSyn (вградено 3D, плъзгачи nE/nI/n/f/Mg, режими, превключватели) и STAGES.chemsyn (STG_CS) ОСТАВАТ.
   Тук: window.__M.chemsyn (за spec-test и за числата в картата „Пресети“, урока и теста) и карта „Пресети“,
   която вика window.__csApply с плоските ключове на старата сцена (mode, nE, nI, n, f, Mg, cnqx, ap5, bic, bzd, tboa).
   Вграденият модел на сцената е с праг −50 и E_Cl −75 mV; числата в картата са от window.__M.chemsyn (праг −45, E_Cl −70).
   Единици: ms, mV, nS, pA, pF, mmol/L, fC. */
(function () {
"use strict";
const ID = "chemsyn";
// ====================== МОДЕЛ (без DOM; model-ref.js буквално) ======================
// chemsyn — постсинаптичен неврон в ЦНС (един компартмент = аксонно хълмче). Време ms, потенциал mV, проводимост nS, ток pA, Cm pF.
// Чист JS без DOM. Стимулите се подават от модела: n импулса с честота f от t = 2 ms (както старият viewChemSyn.start).
(window.__M=window.__M||{})["chemsyn"]={
params0:()=>({mode:"EI",nE:10,nI:5,n:1,f:50,Mg:1,cnqx:0,ap5:0,bic:0,bzd:0,tboa:0,
 Vrest:-65,Vthr:-45,ECl:-70,Eglu:0,Cm:150,tau:15,
 gA:1.35,gN:0.75,gG:5,          // nS на синапс при пълно отваряне
 pr0:0.35,dfac:0.6,tfac:60,     // вероятност за освобождаване, улеснение, τ на улеснението (ms)
 tGlu:1,tGluTboa:4,tGaba:1.2,   // τ на изчистване (ms): EAAT, EAAT блокиран, GAT-1
 kAon:2.2,kAoff:0.19,kNon:0.25,kNoff:0.0066,kGon:2,kGonBzd:5,kGoff:0.18,kGoffBzd:0.07,
 KMg:3.57,sMg:0.062,fCa:0.1,delay:0.7,t0:2}),
init:p=>({t:0,Vm:p.Vrest,Glu:0,GABA:0,AMPA_open:0,NMDA_open:0,GABAA_open:0,fac:0,si:0,q:[],ref:-99,last:-99,nAP:0,Vpk:p.Vrest,Vmin:p.Vrest,QCa:0,GluInt:0}),
B:(V,p)=>1/(1+p.Mg/p.KMg*Math.exp(-p.sMg*V)),
cur(s,p){const M=window.__M.chemsyn,nE=p.mode==="I"?0:p.nE,nI=p.mode==="E"?0:p.nI,B=M.B(s.Vm,p);
 const gA=(p.cnqx?0:1)*nE*p.gA*s.AMPA_open,gN=(p.ap5?0:1)*nE*p.gN*s.NMDA_open*B,gCl=(p.bic?0:1)*nI*p.gG*s.GABAA_open;
 return {nE,nI,B,gA,gN,gCl,iA:gA*(s.Vm-p.Eglu),iN:gN*(s.Vm-p.Eglu),iG:gCl*(s.Vm-p.ECl)}},
step(s,p,dt){const M=window.__M.chemsyn;
 if(s.si<p.n&&s.t>=p.t0+s.si*1000/p.f){s.q.push([s.t+p.delay,Math.min(1,p.pr0*(1+s.fac))]);s.fac+=p.dfac;s.si++;s.last=s.t}
 s.fac*=Math.exp(-dt/p.tfac);
 for(let i=s.q.length-1;i>=0;i--)if(s.t>=s.q[i][0]){const r=s.q[i][1];if(p.mode!=="I")s.Glu+=r;if(p.mode!=="E")s.GABA+=r;s.q.splice(i,1)}
 s.Glu*=Math.exp(-dt/(p.tboa?p.tGluTboa:p.tGlu));s.GABA*=Math.exp(-dt/p.tGaba);s.GluInt+=s.Glu*dt;
 s.AMPA_open+=dt*(p.kAon*s.Glu*(1-s.AMPA_open)-p.kAoff*s.AMPA_open);
 s.NMDA_open+=dt*(p.kNon*s.Glu*(1-s.NMDA_open)-p.kNoff*s.NMDA_open);
 s.GABAA_open+=dt*((p.bzd?p.kGonBzd:p.kGon)*s.GABA*(1-s.GABAA_open)-(p.bzd?p.kGoffBzd:p.kGoff)*s.GABAA_open);
 const c=M.cur(s,p),sp=s.t-s.ref;
 if(c.nE>0)s.QCa+=dt*p.fCa*Math.max(0,-c.iN)/c.nE;
 if(sp<2){s.Vm=sp<0.8?30:-72}
 else{s.Vm+=dt*(-(s.Vm-p.Vrest)/p.tau-(c.iA+c.iN+c.iG)/p.Cm);
  if(s.Vm>=p.Vthr){s.nAP++;s.ref=s.t;s.Vpk=p.Vthr;s.Vm=30}
  else{if(s.Vm>s.Vpk)s.Vpk=s.Vm;if(s.Vm<s.Vmin&&sp>25)s.Vmin=s.Vm}}
 s.t+=dt;return s},
derived(s,p){const M=window.__M.chemsyn,c=M.cur(s,p);
 return {Vm_AIS:s.Vm,EPSP:s.Vpk-p.Vrest,IPSP:s.Vmin-p.Vrest,
  Mg_block:100*(1-c.B),g_AMPA:c.gA,g_NMDA:c.gN,g_Cl:c.gCl,E_Cl:p.ECl,
  I_AMPA:c.iA,I_NMDA:c.iN,I_GABA:c.iG,NMDA_Ca:s.QCa,Glu_exp:s.GluInt,
  thr:s.nAP>0?1:0,Vdist:p.Vthr-s.Vpk}}
};

const M = window.__M[ID];
if (typeof document === "undefined" || typeof zRegister !== "function") return;   // Node: само модел

// ====================== БРАУЗЪР ======================
const T_=x=>(window.T?window.T(x):x),EN=(window.__EN=window.__EN||{}),L=(bg,en)=>{if(en)EN[bg]=en;return bg};
const S=((window.__S=window.__S||{})[ID]={p:M.params0(),s:null,pre:"norm"});
const OLDV=(typeof VIEWS!=="undefined"&&VIEWS[ID])||(typeof viewChemSyn==="function"?viewChemSyn:null);
/*GEN:BEGIN*/
const tests=[
 {q:L("Колко голям е EPSP от едно възбудно окончание върху мотоневрон и колко деполяризация е нужна до прага (Guyton)?","How large is the EPSP from one excitatory terminal on a motor neuron, and how much depolarisation is needed to reach threshold (Guyton)?"),
  opts:[L("0,5–1 mV; до прага 20 mV","0.5–1 mV; 20 mV to threshold"),L("5 mV; до прага 20 mV","5 mV; 20 mV to threshold"),L("20 mV; до прага 20 mV","20 mV; 20 mV to threshold"),L("50–75 mV; до прага 30–40 mV","50–75 mV; 30–40 mV to threshold")],a:0,lvl:"R",stg:2,
  why:[L("Един EPSP е под 1 mV, а от −65 до −45 mV трябват 20 mV, затова са нужни много окончания.","A single EPSP is below 1 mV, and going from −65 to −45 mV takes 20 mV, so many terminals are needed."),
   L("При 5 mV биха стигнали четири окончания, а Guyton дава 40–80.","At 5 mV four terminals would be enough, whereas Guyton gives 40–80."),
   L("Един синапс в ЦНС не достига прага сам, за разлика от нервно-мускулния.","A single CNS synapse does not reach threshold alone, unlike the neuromuscular junction."),
   L("Това е потенциалът на крайната пластинка в мускула, не EPSP в неврон.","That is the end-plate potential in muscle, not an EPSP in a neuron.")],
  expl:L("В модела един синапс дава 1,0 mV, 20 синапса 16,7 mV, а прагът се стига с около 26 (Guyton гл. 46: 40–80).","In the model one synapse gives 1.0 mV, 20 synapses 16.7 mV, and threshold is reached with about 26 (Guyton ch. 46: 40–80).")},
 {q:L("GABA_A се отваря в зрял неврон с потенциал на покой −65 mV. Към коя стойност се движи потенциалът?","GABA_A opens in a mature neuron with a resting potential of −65 mV. Toward which value does the potential move?"),
  opts:["−86 mV","−70 mV","−45 mV","0 mV"],a:1,lvl:"R",stg:3,mech:"gaba",
  why:[L("Това е E_K; към него води GABA_B чрез K⁺ канали, не GABA_A.","That is E_K; GABA_B drives toward it through K⁺ channels, not GABA_A."),
   L("Каналът пропуска Cl⁻ и потенциалът отива към E_Cl ≈ −70 mV.","The channel passes Cl⁻ and the potential moves toward E_Cl ≈ −70 mV."),
   L("Това е прагът в началния сегмент, а не равновесен потенциал на йон.","That is the threshold at the initial segment, not an ion's equilibrium potential."),
   L("Към 0 mV водят неселективните катионни канали AMPA и NMDA.","The non-selective cation channels AMPA and NMDA drive toward 0 mV.")],
  expl:L("IPSP е най-много −5 mV (от −65 до −70 mV); в модела 10 задръжни синапса дават −2,2 mV (Guyton гл. 46).","The IPSP is at most −5 mV (from −65 to −70 mV); in the model 10 inhibitory synapses give −2.2 mV (Guyton ch. 46).")},
 {q:L("При Vm = −65 mV глутаматът отваря AMPA, но през NMDA почти не тече ток. Защо?","At Vm = −65 mV glutamate opens AMPA, yet almost no current flows through NMDA. Why?"),
  opts:[L("NMDA е метаботропен и действа след секунди","NMDA is metabotropic and acts after seconds"),L("Ca²⁺ в цепката е изчерпан от предишния импулс","Ca²⁺ in the cleft was depleted by the previous impulse"),L("Mg²⁺ запушва пората при този потенциал","Mg²⁺ plugs the pore at this potential"),L("NMDA няма място за свързване на глутамат","NMDA has no binding site for glutamate")],a:2,lvl:"U",stg:3,
  why:[L("NMDA е йонен канал; метаботропни са mGluR рецепторите.","NMDA is an ion channel; the metabotropic ones are the mGluR receptors."),
   L("Извънклетъчният Ca²⁺ е около 1,2 mmol/L и един импулс не го променя.","Extracellular Ca²⁺ is about 1.2 mmol/L and one impulse does not change it."),
   L("Отрицателният потенциал вътре държи Mg²⁺ в пората; блокът е 94 % при −65 mV.","The negative potential inside holds Mg²⁺ in the pore; the block is 94 % at −65 mV."),
   L("Глутаматът се свързва с GluN2, а глицинът с GluN1.","Glutamate binds GluN2 and glycine binds GluN1.")],
  expl:L("По Jahr и Stevens блокът е 94 % при −65 mV, 77 % при −40 mV и 49 % при −20 mV ([Mg²⁺] 1 mmol/L).","After Jahr and Stevens the block is 94 % at −65 mV, 77 % at −40 mV and 49 % at −20 mV ([Mg²⁺] 1 mmol/L).")},
 {q:L("Защо NMDA рецепторът се нарича „детектор за съвпадение“?","Why is the NMDA receptor called a “coincidence detector”?"),
  opts:[L("Провежда само при глутамат плюс деполяризация","It conducts only with glutamate plus depolarisation"),L("Отваря се само когато два терминала освободят глутамат в един и същи миг","It opens only when two terminals release glutamate at the same instant"),L("Изисква едновременно свързване на глутамат и GABA","It requires simultaneous binding of glutamate and GABA"),L("Сравнява концентрацията на Ca²⁺ от двете страни на мембраната","It compares the Ca²⁺ concentration on the two sides of the membrane")],a:0,lvl:"U",stg:4,
  why:[L("Глутаматът показва пресинаптична активност, а деполяризацията, която маха Mg²⁺ — постсинаптична.","Glutamate signals presynaptic activity, and the depolarisation that removes Mg²⁺ signals postsynaptic activity."),
   L("Един терминал стига, ако шипът вече е деполяризиран от AMPA токове.","One terminal is enough if the spine is already depolarised by AMPA currents."),
   L("GABA не се свързва с NMDA; коагонистът е глицин или D-серин.","GABA does not bind NMDA; the co-agonist is glycine or D-serine."),
   L("Каналът няма сензор за Ca²⁺ градиента; той само го пропуска.","The channel has no sensor for the Ca²⁺ gradient; it only passes Ca²⁺.")],
  expl:L("Влезлият Ca²⁺ активира CaMKII и вгражда AMPA рецептори (LTP). В модела един импулс дава 3,4 fC Ca²⁺ на синапс, а 5 импулса при 100 Hz — 24 fC.","The Ca²⁺ that enters activates CaMKII and inserts AMPA receptors (LTP). In the model one impulse gives 3.4 fC of Ca²⁺ per synapse, while 5 impulses at 100 Hz give 24 fC.")},
 {q:L("7 синапса получават 5 импулса. При 100 Hz възниква АП, а при 20 Hz сумата е само 9 mV. Причината е:","7 synapses receive 5 impulses. At 100 Hz an AP fires, while at 20 Hz the sum is only 9 mV. The reason is:"),
  opts:[L("При 20 Hz везикулите се изчерпват","At 20 Hz the vesicles are depleted"),L("При 100 Hz прагът на неврона се понижава","At 100 Hz the neuron's threshold falls"),L("Интервалът 10 ms е по-къс от един EPSP","The 10 ms interval is shorter than one EPSP"),L("При 100 Hz всеки отделен EPSP става „всичко или нищо“","At 100 Hz each single EPSP becomes all-or-none")],a:2,lvl:"U",stg:2,
  why:[L("Изчерпването расте с честотата, така че би пречило при 100 Hz, не при 20 Hz.","Depletion grows with frequency, so it would hinder at 100 Hz, not at 20 Hz."),
   L("Прагът в началния сегмент остава −45 mV и при двете честоти.","The threshold at the initial segment stays at −45 mV at both frequencies."),
   L("EPSP трае около 15 ms: при 10 ms се наслагват, а при 50 ms всеки затихва напълно.","An EPSP lasts about 15 ms: at 10 ms they overlap, while at 50 ms each decays fully."),
   L("EPSP е градуиран потенциал и не следва закона „всичко или нищо“.","An EPSP is a graded potential and does not follow the all-or-none law.")],
  expl:L("Това е времева сумация; помага и остатъчният Ca²⁺ в терминала (улеснение). Guyton гл. 46.","This is temporal summation; residual Ca²⁺ in the terminal (facilitation) also helps. Guyton ch. 46.")},
 {q:L("Неврон е точно на E_Cl (−70 mV). GABA_A се отваря, потенциалът не се променя, но EPSP намаляват. Защо?","A neuron sits exactly at E_Cl (−70 mV). GABA_A opens, the potential does not change, yet EPSPs shrink. Why?"),
  opts:[L("GABA блокира AMPA рецепторите","GABA blocks the AMPA receptors"),L("Cl⁻ излиза и деполяризира клетката","Cl⁻ leaves and depolarises the cell"),L("GABA спира освобождаването на глутамат","GABA stops glutamate release"),L("Мембранното съпротивление пада","The membrane resistance falls")],a:3,lvl:"U",stg:3,mech:"gaba",
  why:[L("GABA не се свързва с AMPA; двата рецептора са отделни белтъци.","GABA does not bind AMPA; the two receptors are separate proteins."),
   L("При Vm = E_Cl нетен поток на Cl⁻ няма.","At Vm = E_Cl there is no net Cl⁻ flux."),
   L("Това е пресинаптично задържане през GABA_B, а тук каналът е постсинаптичен.","That is presynaptic inhibition via GABA_B, whereas this channel is postsynaptic."),
   L("Отворените Cl⁻ канали са „теч“: същият възбуден ток дава по-малка промяна на потенциала.","Open Cl⁻ channels are a leak: the same excitatory current gives a smaller change in potential.")],
  expl:L("Това е шунтиращо задържане. В модела 20 възбудни синапса дават 16,7 mV, а с 10 задръжни — само 10 mV.","This is shunting inhibition. In the model 20 excitatory synapses give 16.7 mV, but only 10 mV with 10 inhibitory ones.")},
 {q:L("Защо предозирането с барбитурат потиска дишането по-тежко от предозирането само с бензодиазепин?","Why does a barbiturate overdose depress breathing more severely than an overdose of a benzodiazepine alone?"),
  opts:[L("Барбитуратът блокира NMDA, а бензодиазепинът не","The barbiturate blocks NMDA and the benzodiazepine does not"),L("Барбитуратът отваря GABA_A и без GABA","The barbiturate opens GABA_A even without GABA"),L("Бензодиазепинът не преминава в мозъка","The benzodiazepine does not enter the brain"),L("Бензодиазепинът действа на GABA_B, а не на GABA_A","The benzodiazepine acts on GABA_B, not GABA_A")],a:1,lvl:"U",stg:2,mech:"gaba",
  why:[L("Блок на NMDA е механизмът на кетамина, не основният на барбитуратите.","NMDA block is the mechanism of ketamine, not the main one of barbiturates."),
   L("Това става при висока доза; бензодиазепинът само учестява отварянето при наличен GABA и има таван.","This happens at high dose; a benzodiazepine only makes opening more frequent when GABA is present, so it has a ceiling."),
   L("Бензодиазепините са липофилни и навлизат в мозъка за минути.","Benzodiazepines are lipophilic and enter the brain within minutes."),
   L("И двата се свързват с GABA_A: бензодиазепинът на границата α–γ, барбитуратът в трансмембранната част.","Both bind GABA_A: the benzodiazepine at the α–γ interface, the barbiturate in the transmembrane part.")],
  expl:L("Бензодиазепинът увеличава честотата, барбитуратът — времетраенето на отваряне. В модела бензодиазепинът усилва IPSP от −2,2 на −3,5 mV.","A benzodiazepine increases the frequency, a barbiturate the duration of opening. In the model the benzodiazepine strengthens the IPSP from −2.2 to −3.5 mV.")},
 {q:L("Новородено на 3 дни е с гърчове, които слабо се повлияват от фенобарбитал. В незрелите неврони GABA деполяризира, защото:","A 3-day-old newborn has seizures that respond poorly to phenobarbital. In immature neurons GABA depolarises because:"),
  opts:[L("GABA_A при новороденото пропуска Na⁺ вместо Cl⁻","Neonatal GABA_A passes Na⁺ instead of Cl⁻"),L("KCC2 изнася твърде много Cl⁻ и E_Cl е под −90 mV","KCC2 extrudes too much Cl⁻ and E_Cl is below −90 mV"),L("NKCC1 натрупва Cl⁻ и E_Cl е над покоя","NKCC1 accumulates Cl⁻ and E_Cl is above rest"),L("Потенциалът на покой при новороденото е положителен","The neonatal resting potential is positive")],a:2,lvl:"A",stg:3,mech:"gaba",
  why:[L("Каналът е същият анионен канал; променен е градиентът на Cl⁻.","The channel is the same anion channel; it is the Cl⁻ gradient that differs."),
   L("Силен KCC2 е характерен за зрелия неврон и прави GABA хиперполяризиращ.","Strong KCC2 is typical of the mature neuron and makes GABA hyperpolarising."),
   L("При E_Cl ≈ −45 mV отварянето на канала изкарва Cl⁻ и мембраната се деполяризира.","With E_Cl ≈ −45 mV, opening the channel lets Cl⁻ leave and the membrane depolarises."),
   L("Покоят е отрицателен и при новороденото; разликата е във вътреклетъчния Cl⁻.","The resting potential is negative in the newborn too; the difference is intracellular Cl⁻.")],
  expl:L("В модела при E_Cl −45 mV 10 „задръжни“ синапса деполяризират с 8,6 mV, а при −70 mV хиперполяризират с 2,2 mV. Буметанидът блокира NKCC1.","In the model, at E_Cl −45 mV 10 “inhibitory” synapses depolarise by 8.6 mV, whereas at −70 mV they hyperpolarise by 2.2 mV. Bumetanide blocks NKCC1.")},
 {q:L("68-годишен мъж с исхемичен инсулт. В зоната около инфаркта невроните загиват часове по-късно. Кой механизъм го обяснява?","A 68-year-old man has an ischaemic stroke. In the zone around the infarct neurons die hours later. Which mechanism explains this?"),
  opts:[L("EAAT спира без ATP и през NMDA влиза много Ca²⁺","EAAT stops without ATP and much Ca²⁺ enters via NMDA"),L("Без ATP GABA_A остава отворен и невроните се хиперполяризират трайно","Without ATP GABA_A stays open and neurons hyperpolarise permanently"),L("Mg²⁺ се натрупва в цепката и блокира AMPA рецепторите","Mg²⁺ accumulates in the cleft and blocks AMPA receptors"),L("Глутаматът се окислява до токсичен продукт в цепката","Glutamate is oxidised to a toxic product in the cleft")],a:0,lvl:"A",stg:5,
  why:[L("EAAT зависи от Na⁺ градиента; глутаматът се задържа, деполяризацията маха Mg²⁺ блока и Ca²⁺ активира протеази.","EAAT depends on the Na⁺ gradient; glutamate lingers, depolarisation removes the Mg²⁺ block and Ca²⁺ activates proteases."),
   L("Хиперполяризацията би пазила невроните, а при исхемия те се деполяризират.","Hyperpolarisation would protect neurons, whereas in ischaemia they depolarise."),
   L("Mg²⁺ блокира NMDA, не AMPA, и не се натрупва при исхемия.","Mg²⁺ blocks NMDA, not AMPA, and does not accumulate in ischaemia."),
   L("В цепката няма ензим, който да окислява глутамата.","There is no enzyme in the cleft that oxidises glutamate.")],
  expl:L("В модела блокът на EAAT учетворява експозицията на глутамат (33 срещу 8,2 mmol/L·ms) и дава 19 АП вместо 10 (Boron гл. 13).","In the model EAAT block quadruples glutamate exposure (33 vs 8.2 mmol/L·ms) and gives 19 APs instead of 10 (Boron ch. 13).")},
 {q:L("Дете получава кетамин за наместване на фрактура: не реагира на болка, но диша само. Кой е основният механизъм?","A child receives ketamine for fracture reduction: no response to pain, yet breathing spontaneously. What is the main mechanism?"),
  opts:[L("Засилва GABA_A като бензодиазепин","It enhances GABA_A like a benzodiazepine"),L("Блокира волтаж-зависимите Na⁺ канали","It blocks voltage-gated Na⁺ channels"),L("Активира EAAT и изчиства глутамата","It activates EAAT and clears glutamate"),L("Запушва пората на NMDA канала","It plugs the pore of the NMDA channel")],a:3,lvl:"A",stg:4,
  why:[L("Такъв е механизмът на бензодиазепините и пропофола, не на кетамина.","That is the mechanism of benzodiazepines and propofol, not of ketamine."),
   L("Така действат локалните анестетици като лидокаина.","That is how local anaesthetics such as lidocaine act."),
   L("Няма лекарство в практиката, което да ускорява EAAT; кетаминът не го прави.","No drug in practice speeds up EAAT, and ketamine does not."),
   L("Блокира отворения канал: бързият AMPA EPSP остава, но бавният NMDA компонент и входът на Ca²⁺ отпадат.","It blocks the open channel: the fast AMPA EPSP remains, but the slow NMDA component and Ca²⁺ entry are lost.")],
  expl:L("В модела (7 синапса, 5 × 100 Hz) без NMDA сумата е 19,2 mV, под прага, и Ca²⁺ не влиза; без блок има АП и 24 fC Ca²⁺.","In the model (7 synapses, 5 × 100 Hz) without NMDA the sum is 19.2 mV, below threshold, and no Ca²⁺ enters; unblocked there is an AP and 24 fC of Ca²⁺.")},
 {q:L("Градинар с убодна рана получава тризмус и болезнени спазми при шум. Как действа тетаничният токсин?","A gardener with a puncture wound develops trismus and painful spasms on noise. How does tetanus toxin act?"),
  opts:[L("Блокира глициновия рецептор на мотоневрона","It blocks the glycine receptor on the motor neuron"),L("Спира освобождаването на глицин и GABA","It stops release of glycine and GABA"),L("Блокира ацетилхолинестеразата в крайната пластинка","It blocks acetylcholinesterase at the end plate"),L("Спира освобождаването на ацетилхолин от мотоневрона","It stops acetylcholine release from the motor neuron")],a:1,lvl:"A",stg:1,mech:"gaba",
  why:[L("Това е стрихнинът; клиниката е сходна, но мишената е рецепторът.","That is strychnine; the picture is similar, but the target is the receptor."),
   L("Токсинът реже синаптобревина в задръжните интерневрони и мотоневроните остават без задържане.","The toxin cleaves synaptobrevin in inhibitory interneurons, leaving motor neurons without inhibition."),
   L("Така действат неостигминът и органофосфатите.","That is how neostigmine and organophosphates act."),
   L("Това е ботулиновият токсин, който дава вяла, а не спастична парализа.","That is botulinum toxin, which gives flaccid rather than spastic paralysis.")],
  expl:L("В модела без задържане същият вход (15 синапса, 5 × 100 Hz) дава 4 АП вместо нула (Guyton гл. 46).","In the model, without inhibition the same input (15 synapses, 5 × 100 Hz) gives 4 APs instead of none (Guyton ch. 46).")},
 {q:L("Тревожна пациентка хипервентилира: pH 7,60, PaCO₂ 22 mmHg, изтръпване около устата. Как алкалозата променя невроните?","An anxious patient hyperventilates: pH 7.60, PaCO₂ 22 mmHg, tingling around the mouth. How does alkalosis change neurons?"),
  opts:[L("Потиска ги, както ацидозата при диабетна кома","It depresses them, as acidosis does in diabetic coma"),L("Блокира GABA_A рецепторите директно","It blocks GABA_A receptors directly"),L("Спира възбудимостта за секунди, както хипоксията","It stops excitability within seconds, as hypoxia does"),L("Повишава възбудимостта им","It raises their excitability")],a:3,lvl:"A",stg:2,
  why:[L("Така действа ацидозата; алкалозата прави обратното.","That is acidosis; alkalosis does the opposite."),
   L("Алкалозата не е лиганд на GABA_A; ефектът е върху общата възбудимост.","Alkalosis is not a GABA_A ligand; the effect is on overall excitability."),
   L("Така действа спирането на кислорода, а не промяната на pH.","That is the effect of cutting off oxygen, not of a pH change."),
   L("По Guyton при pH 7,8–8,0 се появяват гърчове, особено при епилепсия.","According to Guyton seizures appear at pH 7.8–8.0, especially in epilepsy.")],
  expl:L("Guyton гл. 46: алкалозата повишава, ацидозата намалява възбудимостта (под pH 7,0 — кома). Моделът не смята pH.","Guyton ch. 46: alkalosis raises and acidosis lowers excitability (below pH 7.0, coma). The model does not compute pH.")},
];
const EXP=[
 {q:L("Пространствена сумация: стигат ли 20 едновременни възбудни синапса до прага (−45 mV)?","Spatial summation: do 20 simultaneous excitatory synapses reach threshold (−45 mV)?"),
  opts:[L("Да, с голям запас","Yes, with a wide margin"),L("Не: сумата е 16,7 mV; трябват около 26","No: the sum is 16.7 mV; about 26 are needed"),L("Не: синапсите не се сумират","No: synapses do not summate")],a:1,set:{"mode": "E", "nE": 20, "nI": 0, "n": 1, "f": 50, "Mg": 1},
  expl:L("Всеки синапс дава около 1 mV, а до прага са 20 mV. Вдигни на 26: възниква АП.","Each synapse gives about 1 mV and threshold is 20 mV away. Raise it to 26: an AP fires.")},
 {q:L("Времева сумация: 7 синапса, 5 импулса при 100 Hz. Ще има ли АП?","Temporal summation: 7 synapses, 5 impulses at 100 Hz. Will an AP fire?"),
  opts:[L("Не, 7 синапса са малко","No, 7 synapses are too few"),L("Да: EPSP се наслагват; при 20 Hz сумата е само 9 mV","Yes: the EPSPs overlap; at 20 Hz the sum is only 9 mV"),L("Да, и при 20 Hz","Yes, at 20 Hz as well")],a:1,set:{"mode": "E", "nE": 7, "nI": 0, "n": 5, "f": 100, "Mg": 1},
  expl:L("Интервалът 10 ms е по-къс от EPSP (≈ 15 ms), а деполяризацията маха част от Mg²⁺ блока и NMDA добавя ток. Смени на 20 Hz: АП изчезва.","The 10 ms interval is shorter than the EPSP (≈ 15 ms), and depolarisation removes part of the Mg²⁺ block so NMDA adds current. Switch to 20 Hz: the AP disappears.")},
 {q:L("Блокираш AMPA (CNQX) и махаш Mg²⁺. Остава ли EPSP?","You block AMPA (CNQX) and remove Mg²⁺. Does an EPSP remain?"),
  opts:[L("Не","No"),L("Да: бавен NMDA EPSP от 4,4 mV; с Mg²⁺ 1 mmol/L е само 0,3 mV","Yes: a slow NMDA EPSP of 4.4 mV; with Mg²⁺ 1 mmol/L it is only 0.3 mV"),L("Да, по-бърз от нормалния","Yes, faster than normal")],a:1,set:{"mode": "E", "nE": 15, "nI": 0, "n": 1, "f": 50, "Mg": 0, "cnqx": 1},
  expl:L("В покой Mg²⁺ запушва 94 % от NMDA каналите. Без Mg²⁺ те провеждат и при −65 mV. Върни Mg²⁺ на 1 mmol/L: EPSP почти изчезва.","At rest Mg²⁺ plugs 94 % of NMDA channels. Without Mg²⁺ they conduct even at −65 mV. Return Mg²⁺ to 1 mmol/L: the EPSP nearly disappears.")},
 {q:L("30 възбудни и 3 задръжни синапса дават АП. Добавяш бензодиазепин. Какво става?","30 excitatory and 3 inhibitory synapses give an AP. You add a benzodiazepine. What happens?"),
  opts:[L("АП става по-голям","The AP gets larger"),L("АП изчезва: EPSP спира на 16,8 mV","The AP disappears: the EPSP stops at 16.8 mV"),L("Нищо: няма GABA","Nothing: there is no GABA")],a:1,set:{"mode": "EI", "nE": 30, "nI": 3, "n": 1, "f": 50, "Mg": 1, "bzd": 1},
  expl:L("Бензодиазепинът не отваря канала сам, а усилва действието на освободения GABA: повече Cl⁻ проводимост шунтира EPSP. Изключи го и АП се връща.","The benzodiazepine does not open the channel itself; it enhances the released GABA: more Cl⁻ conductance shunts the EPSP. Switch it off and the AP returns.")},
];
const gl=[
 {t:L("Глутамат","Glutamate"),re:"глутамат(а|ът|ен|ни|ергич[а-я]*)?",d:L("Основният възбуден медиатор в ЦНС. Действа чрез AMPA, NMDA и каинатни канали и чрез метаботропни рецептори.","The main excitatory transmitter in the CNS. It acts through AMPA, NMDA and kainate channels and through metabotropic receptors.")},
 {t:"EPSP",re:"EPSP|ВПСП|възбуд[а-я]+ постсинаптич[а-я]+ потенциал[а-я]*",d:L("Възбуден постсинаптичен потенциал: градуирана деполяризация от 0,5–1 mV на синапс, трае около 15 ms.","Excitatory postsynaptic potential: a graded depolarisation of 0.5–1 mV per synapse lasting about 15 ms.")},
 {t:"IPSP",re:"IPSP|ЗПСП|задръж[а-я]+ постсинаптич[а-я]+ потенциал[а-я]*",d:L("Задръжен постсинаптичен потенциал: изместване към E_Cl (−70 mV), най-много около −5 mV.","Inhibitory postsynaptic potential: a shift toward E_Cl (−70 mV), at most about −5 mV.")},
 {t:L("NMDA рецептор","NMDA receptor"),re:"NMDA( рецептор[а-я]*| канал[а-я]*)?",d:L("Глутаматен канал (GluN1/GluN2), пропусклив за Ca²⁺. Иска глутамат, глицин и деполяризация, която маха Mg²⁺.","A glutamate-gated channel (GluN1/GluN2) permeable to Ca²⁺. It needs glutamate, glycine and a depolarisation that removes Mg²⁺.")},
 {t:L("Детектор за съвпадение","Coincidence detector"),re:"детектор[а-я]* (за|на) съвпадение",d:L("Свойство на NMDA: провежда само при едновременна пресинаптична (глутамат) и постсинаптична (деполяризация) активност.","A property of NMDA: it conducts only with simultaneous presynaptic (glutamate) and postsynaptic (depolarisation) activity.")},
 {t:L("GABA_A рецептор","GABA_A receptor"),re:"GABA_A( рецептор[а-я]*)?",d:L("Пентамерен Cl⁻ канал (2α, 2β, γ). Мишена на бензодиазепини, барбитурати и етанол.","A pentameric Cl⁻ channel (2α, 2β, γ). The target of benzodiazepines, barbiturates and ethanol.")},
 {t:L("Шунтиращо задържане","Shunting inhibition"),re:"шунт[а-я]*( задържане)?",d:L("Отворените Cl⁻ канали намаляват мембранното съпротивление и EPSP стават по-малки дори без хиперполяризация.","Open Cl⁻ channels lower the membrane resistance, so EPSPs become smaller even without hyperpolarisation.")},
 {t:L("Сумация","Summation"),re:"(пространствен[а-я]* |времев[а-я]* )?сумаци[а-я]*",d:L("Събиране на постсинаптични потенциали: пространствена (едновременно от много синапси) и времева (последователни импулси през интервал под ≈ 15 ms).","Addition of postsynaptic potentials: spatial (simultaneous, from many synapses) and temporal (successive impulses less than ≈ 15 ms apart).")},
 {t:"EAAT",re:"EAAT[0-9]?",d:L("Преносител на глутамат в астроцитите: внася глутамат с 3 Na⁺ и H⁺ срещу K⁺.","The glutamate transporter of astrocytes: it imports glutamate with 3 Na⁺ and H⁺ in exchange for K⁺.")},
 {t:L("Ексцитотоксичност","Excitotoxicity"),re:"екс(ц|ай)(и)?тотоксичн[а-я]*",d:L("Увреждане на неврони от задържан глутамат: прекомерен вход на Ca²⁺ през NMDA при исхемия.","Neuronal injury from lingering glutamate: excessive Ca²⁺ entry through NMDA in ischaemia.")},
 {t:L("NKCC1 и KCC2","NKCC1 and KCC2"),re:"NKCC1|KCC2",d:L("Преносители на Cl⁻: NKCC1 го внася (незрял неврон, GABA деполяризира), KCC2 го изнася (зрял неврон).","Cl⁻ transporters: NKCC1 imports it (immature neuron, GABA depolarises), KCC2 extrudes it (mature neuron).")},
];
/*GEN:END*/

// ---------- ПРЕСЕТИ (spec.presets) ----------
// set = плоските ключове; едни и същи за модела и за стария __csApply (пропуснат превключвател = 0)
const PRE=[
 {key:"norm",label:L("Норма","Normal"),set:{mode:"EI",nE:30,nI:3,n:1,f:50,Mg:1},
  info:L("30 възбудни и 3 задръжни синапса, един залп: EPSP стига прага (−45 mV) и възниква 1 АП.","30 excitatory and 3 inhibitory synapses, one volley: the EPSP reaches threshold (−45 mV) and 1 AP fires.")},
 {key:"bzd",label:L("Бензодиазепин","Benzodiazepine"),set:{mode:"EI",nE:30,nI:3,n:1,f:50,Mg:1,bzd:1},
  info:L("Същият вход, но GABA_A се отваря по-често и по-дълго: EPSP спира на 16,8 mV (−48 mV), АП няма.","Same input, but GABA_A opens more often and for longer: the EPSP stops at 16.8 mV (−48 mV), no AP.")},
 {key:"ket",label:L("Кетамин (блок на NMDA)","Ketamine (NMDA block)"),set:{mode:"E",nE:7,nI:0,n:5,f:100,Mg:1,ap5:1},
  info:L("7 синапса, 5 импулса при 100 Hz. Без NMDA сумата е 19,2 mV и Ca²⁺ не влиза; без блок има 1 АП и 24 fC Ca²⁺.","7 synapses, 5 impulses at 100 Hz. Without NMDA the sum is 19.2 mV and no Ca²⁺ enters; unblocked there is 1 AP and 24 fC of Ca²⁺.")},
 {key:"exc",label:L("Ексцитотоксичност (инсулт)","Excitotoxicity (stroke)"),set:{mode:"E",nE:20,nI:0,n:10,f:100,Mg:1,tboa:1},
  info:L("EAAT не работи: експозицията на глутамат е 4 пъти по-голяма (33 срещу 8,2 mmol/L·ms), АП са 19 вместо 10, Ca²⁺ 61 срещу 46 fC.","EAAT is not working: glutamate exposure is 4 times larger (33 vs 8.2 mmol/L·ms), 19 APs instead of 10, Ca²⁺ 61 vs 46 fC.")},
 {key:"strych",label:L("Стрихнин / тетанус","Strychnine / tetanus"),set:{mode:"EI",nE:15,nI:10,n:5,f:100,Mg:1,bic:1},
  info:L("Задържането е махнато: същият вход (15 възбудни, 5 × 100 Hz) дава 4 АП. С работещо задържане EPSP е 12 mV и АП няма.","Inhibition is removed: the same input (15 excitatory, 5 × 100 Hz) gives 4 APs. With inhibition intact the EPSP is 12 mV and no AP fires.")}
];
const SCENE=L("Графиката на сцената е от вградения ѝ опростен модел (праг −50 mV, E_Cl −75 mV) и може да се различава с няколко mV. Числата тук, в урока и в теста са от пълния модел (праг −45 mV, E_Cl −70 mV).","The plot in the scene comes from its built-in simplified model (threshold −50 mV, E_Cl −75 mV) and may differ by a few mV. The numbers here, in the lesson and in the test come from the full model (threshold −45 mV, E_Cl −70 mV).");
const f=(x,d)=>typeof fmt==="function"?fmt(x,d):Number(x).toFixed(d).replace(".",",");
// пълният модел за даден пресет (dt 0,02 ms, 300 ms — както spec.run) → редове за статистиките
function runModel(set){
  const p=Object.assign(M.params0(),set||{}),s=M.init(p),rest=M.derived(s,p).Mg_block;
  for(let i=0;i<15000;i++)M.step(s,p,0.02);
  return Object.assign({p,MgRest:rest},M.derived(s,p),{nAP:s.nAP,Vpk:s.Vpk});
}
function statsHTML(d){
  const mV=T_(L("mV","mV")),row=(k,v)=>`<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  const drugs=[["cnqx","CNQX"],["ap5",T_(L("блок на NMDA","NMDA block"))],["bic",T_(L("блок на задържането","inhibition blocked"))],["bzd",T_(L("бензодиазепин","benzodiazepine"))],["tboa",T_(L("блок на EAAT","EAAT block"))]].filter(x=>d.p[x[0]]).map(x=>x[1]);
  return row(T_(L("Възбудни / задръжни синапси","Excitatory / inhibitory synapses")),(d.p.mode==="I"?0:d.p.nE)+" / "+(d.p.mode==="E"?0:d.p.nI))+
    row(T_(L("Импулси × честота","Impulses × frequency")),d.p.n+" × "+f(d.p.f,0)+" "+T_(L("Hz","Hz")))+
    row(T_(L("Пиков EPSP (до прага 20 mV)","Peak EPSP (20 mV to threshold)")),f(d.EPSP,1)+" "+mV)+
    row(T_(L("Пиков Vm под прага","Peak subthreshold Vm")),f(d.Vpk,1)+" "+mV)+
    row(T_(L("Акционни потенциали","Action potentials")),String(d.nAP))+
    row(T_(L("Най-голям IPSP","Largest IPSP")),f(d.IPSP,1)+" "+mV)+
    row(T_(L("Mg²⁺ блок на NMDA в покой","Mg²⁺ block of NMDA at rest")),f(d.MgRest,0)+" %")+
    row(T_(L("Ca²⁺ през NMDA","Ca²⁺ through NMDA")),f(d.NMDA_Ca,1)+" "+T_(L("fC/синапс","fC/synapse")))+
    row(T_(L("Експозиция на глутамат","Glutamate exposure")),f(d.Glu_exp,1)+" "+T_(L("mmol/L·ms","mmol/L·ms")))+
    row(T_(L("Лекарство / блок","Drug / block")),drugs.length?drugs.join(", "):"—");
}

// ---------- ИЗГЛЕД: старият viewChemSyn + карта „Пресети“ ----------
function view(main){
  S.p=M.params0();S.s=null;S.pre="norm";
  if(!OLDV)return;
  OLDV(main);
  const ctl=main.querySelector("#ctl"),ap=window.__csApply;
  if(!ctl||typeof ap!=="function")return;
  const card=document.createElement("div");card.className="card";
  card.innerHTML=`<h3 style="margin:0 0 8px">${T_(L("Пресети","Presets"))}</h3>
   <div class="btns" style="gap:8px;flex-wrap:wrap">${PRE.map(q=>`<button class="b" data-pre="${q.key}" style="min-height:44px">${T_(q.label)}</button>`).join("")}</div>
   <div class="note" id="csPre" style="margin-top:10px"></div>
   <div class="stats" id="csSt" style="margin-top:10px"></div>
   <p id="csSrc" style="margin:8px 0 0;font-size:14px;color:var(--muted)"></p>`;
  (ctl.parentNode&&ctl.parentNode.classList.contains("grid2")?ctl.parentNode:ctl).insertAdjacentElement("afterend",card);
  const note=card.querySelector("#csPre"),stEl=card.querySelector("#csSt"),src=card.querySelector("#csSrc");
  let busy=0;
  const mark=()=>{card.querySelectorAll("[data-pre]").forEach(b=>{const on=b.dataset.pre===S.pre;b.classList.toggle("primary",on);b.setAttribute("aria-pressed",on?"true":"false")});
    const q=PRE.find(x=>x.key===S.pre);
    if(!q){note.innerHTML=T_(L("Собствени настройки: стойностите са от плъзгачите и превключвателите по-горе. Избери пресет, за да видиш числата на пълния модел.","Custom settings: the values come from the sliders and toggles above. Pick a preset to see the numbers of the full model."));
      stEl.innerHTML="";src.textContent="";return}
    note.innerHTML="<b>"+T_(q.label)+".</b> "+T_(q.info);
    let d=null;try{d=runModel(q.set);S.p=d.p}catch(e){console.error(e)}
    stEl.innerHTML=d?statsHTML(d):"";
    src.textContent=d?T_(SCENE):""};
  const go=q=>{S.pre=q.key;busy=1;try{ap(Object.assign({},q.set))}finally{busy=0}mark()};
  card.querySelectorAll("[data-pre]").forEach(b=>b.onclick=()=>go(PRE.find(x=>x.key===b.dataset.pre)));
  // ръчна промяна на плъзгач, режим или превключвател → вече не е пресет
  const custom=()=>{if(busy||S.pre==null)return;S.pre=null;S.p=M.params0();mark()};
  ctl.addEventListener("input",custom);ctl.addEventListener("click",e=>{if(e.target&&e.target.closest&&e.target.closest("button"))custom()});
  const mode=main.querySelector("#mode");
  if(mode)mode.addEventListener("change",custom);
  // експериментите задават плосък set → направо в стария apply
  const ex=main.querySelector("#ex");
  if(ex&&typeof experiments==="function"&&typeof EXP_CS!=="undefined"){ex.innerHTML="";
    experiments(ex,EXP_CS,ID,set=>{S.pre=null;S.p=M.params0();mark();busy=1;try{ap(set||{})}finally{busy=0}})}
  // началното състояние на стария изглед не е пресет (nE 10, nI 5), затова „Норма“ се прилага веднъж
  go(PRE[0]);
  (window.__cleanups=window.__cleanups||[]).push(()=>{S.p=M.params0();S.s=null;S.pre="norm";
    if(window.__csApply===ap){try{delete window.__csApply}catch(e){window.__csApply=undefined}}});
}

// ---------- „Виж в 3D“: STG_CS (id stgCS) има два механизма; GABA-въпросите (q.mech "gaba" от GEN) първо сменят механизма; stg е номерът вътре в механизма ----------
try{if(typeof qStgBtn==="function"){
  const o=qStgBtn;
  window.qStgBtn=function(q,key){const b=o(q,key);
    if(!b||key!==ID)return b;
    b.onclick=()=>{const t=document.querySelector('.booktabs [data-tab="sim"]');if(t)t.click();let n=0;
      const run=()=>{const g=window.__stg&&(window.__stg.stgCS||window.__stg[ID]);
        if(g&&g.go){if(g.mech)g.mech(q.mech==="gaba"?"gaba":"glu",true);g.go(q.stg-1);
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
 title:L("Химичен синапс в ЦНС","Chemical synapse in the CNS"),
 lead:L("Един неврон в ЦНС получава хиляди синапси. Всеки от тях променя мембранния потенциал с около 1 mV — възбудните нагоре (EPSP), задръжните надолу (IPSP). Дали ще тръгне акционен потенциал, решава сборът им в аксонното хълмче.",
  "A neuron in the CNS receives thousands of synapses. Each one shifts the membrane potential by about 1 mV — excitatory ones up (EPSP), inhibitory ones down (IPSP). Whether an action potential fires is decided by their sum at the axon hillock."),
 adv:L("3D модел на глутаматергичен и GABA-ергичен синапс по етапи и модел на сумацията с AMPA, NMDA, GABA_A и EAAT · Guyton & Hall, 14 изд., гл. 46; Boron & Boulpaep, 3 изд., гл. 13; Jahr и Stevens, 1990",
  "Staged 3D model of a glutamatergic and a GABAergic synapse and a model of summation with AMPA, NMDA, GABA_A and EAAT · Guyton & Hall, 14th ed., ch. 46; Boron & Boulpaep, 3rd ed., ch. 13; Jahr and Stevens, 1990"),
 secs:[
  {h:L("Цел","Purpose"),fig:fig("psp"),cap:L("EPSP приближава мембраната до прага, IPSP я отдалечава.","An EPSP moves the membrane toward threshold, an IPSP moves it away."),
   html:L("<p>Синапсът в ЦНС не предава сигнала едно към едно, както нервно-мускулният. Той <b>пресмята</b>: невронът събира възбудните и задръжните входове и изпраща акционен потенциал само ако сборът в аксонното хълмче стигне прага.</p><p>Предаването е химично: медиаторът се освобождава от пресинаптичното окончание, пресича цепка от около 20 nm и отваря йонни канали в постсинаптичната мембрана. Основният възбуден медиатор в мозъка е <b>глутаматът</b>, основният задръжен е <b>GABA</b> (в гръбначния мозък и глицинът).</p>",
    "<p>A CNS synapse does not pass the signal one-to-one as the neuromuscular junction does. It <b>computes</b>: the neuron adds up its excitatory and inhibitory inputs and sends an action potential only if the sum at the axon hillock reaches threshold.</p><p>Transmission is chemical: the transmitter is released from the presynaptic terminal, crosses a cleft of about 20 nm and opens ion channels in the postsynaptic membrane. The main excitatory transmitter in the brain is <b>glutamate</b>, the main inhibitory one is <b>GABA</b> (in the spinal cord also glycine).</p>")},
  {h:L("Норма","Normal values"),
   html:L("<p>Стойностите са от Guyton, гл. 46, и от модела на темата:</p>","<p>The values are from Guyton, ch. 46, and from the model of this topic:</p>")+li([
    L("потенциал на покой на мотоневрона <b>−65 mV</b>, праг около <b>−45 mV</b>: до прага са нужни 20 mV;","resting potential of the motor neuron <b>−65 mV</b>, threshold about <b>−45 mV</b>: 20 mV are needed to reach it;"),
    L("един възбуден синапс дава EPSP от <b>0,5–1 mV</b> (в модела 1,0 mV), който трае около 15 ms;","one excitatory synapse gives an EPSP of <b>0.5–1 mV</b> (1.0 mV in the model) that lasts about 15 ms;"),
    L("за АП трябват 40–80 едновременни окончания по Guyton; в модела 20 синапса дават 16,7 mV, а прагът се стига с около 26;","an AP needs 40–80 simultaneous terminals according to Guyton; in the model 20 synapses give 16.7 mV and threshold is reached with about 26;"),
    L("обратен потенциал на глутаматните канали <b>0 mV</b>; равновесен потенциал на Cl⁻ <b>−70 mV</b>;","reversal potential of glutamate channels <b>0 mV</b>; Cl⁻ equilibrium potential <b>−70 mV</b>;"),
    L("при −65 mV и [Mg²⁺] 1 mmol/L са запушени около <b>94 %</b> от NMDA каналите;","at −65 mV and [Mg²⁺] 1 mmol/L about <b>94 %</b> of NMDA channels are plugged;"),
    L("синаптично закъснение около 0,5–0,7 ms; глутаматът се изчиства от цепката за около 1 ms.","synaptic delay about 0.5–0.7 ms; glutamate is cleared from the cleft within about 1 ms.")])},
  {h:L("Механизъм","Mechanism"),
   html:L("<p><b>Възбуден (глутаматергичен) синапс:</b></p>","<p><b>Excitatory (glutamatergic) synapse:</b></p>")+ol([
    L("АП отваря Ca²⁺ каналите в окончанието и везикулите изсипват глутамат в цепката.","The AP opens Ca²⁺ channels in the terminal and vesicles release glutamate into the cleft."),
    L("<b>AMPA рецепторите</b> се отварят за около милисекунда: Na⁺ навлиза и дава бързия EPSP.","<b>AMPA receptors</b> open within about a millisecond: Na⁺ enters and produces the fast EPSP."),
    L("<b>NMDA рецепторът</b> също свързва глутамат (и глицин), но в покой пората му е запушена от Mg²⁺.","The <b>NMDA receptor</b> also binds glutamate (and glycine), but at rest its pore is plugged by Mg²⁺."),
    L("Ако мембраната вече е деполяризирана, Mg²⁺ излиза и през NMDA влизат Na⁺ и <b>Ca²⁺</b>. Каналът работи само при съвпадение на глутамат и деполяризация — <b>детектор на съвпадение</b>, основа на дълготрайното потенциране.","If the membrane is already depolarised, Mg²⁺ leaves and Na⁺ and <b>Ca²⁺</b> enter through NMDA. The channel works only when glutamate and depolarisation coincide — a <b>coincidence detector</b>, the basis of long-term potentiation."),
    L("Преносителите <b>EAAT</b> в астроцитите прибират глутамата (с 3 Na⁺ и H⁺ срещу K⁺); там той става глутамин и се връща в неврона.","<b>EAAT</b> transporters in astrocytes take glutamate up (with 3 Na⁺ and H⁺ in exchange for K⁺); there it becomes glutamine and returns to the neuron.")])+
   L("<p><b>Задръжен (GABA-ергичен) синапс:</b> GABA отваря <b>GABA_A</b> — канал за Cl⁻. Тъй като E_Cl (−70 mV) е близо до покоя, IPSP е малък, но отворената Cl⁻ проводимост „дава на късо“ възбудните токове (<b>шунтиращо задържане</b>). GABA се прибира от GAT-1.</p>",
    "<p><b>Inhibitory (GABAergic) synapse:</b> GABA opens <b>GABA_A</b> — a Cl⁻ channel. Because E_Cl (−70 mV) is close to rest, the IPSP is small, but the open Cl⁻ conductance short-circuits excitatory currents (<b>shunting inhibition</b>). GABA is taken up by GAT-1.</p>")},
  {h:L("Регулация: сумация и какво я променя","Regulation: summation and what changes it"),fig:fig("summation"),cap:L("Пространствена и времева сумация на EPSP.","Spatial and temporal summation of EPSPs."),
   html:li([
    L("<b>Пространствена сумация.</b> EPSP от различни синапси, активни едновременно, се събират. В модела 20 синапса дават 16,7 mV (без АП), а 26 стигат прага.","<b>Spatial summation.</b> EPSPs from different synapses active at the same time add up. In the model 20 synapses give 16.7 mV (no AP), while 26 reach threshold."),
    L("<b>Времева сумация.</b> Ако следващият импулс дойде, преди предишният EPSP да е затихнал (≈ 15 ms), те се наслагват. Седем синапса с 5 импулса при 100 Hz дават АП; при 20 Hz сумата е само 9 mV.","<b>Temporal summation.</b> If the next impulse arrives before the previous EPSP has decayed (≈ 15 ms), they superimpose. Seven synapses with 5 impulses at 100 Hz give an AP; at 20 Hz the sum is only 9 mV."),
    L("<b>NMDA и Mg²⁺.</b> Деполяризацията маха Mg²⁺ блока и NMDA добавя ток точно когато входът е силен. С блокирани AMPA и без Mg²⁺ остава бавен NMDA EPSP от 4,4 mV; с Mg²⁺ 1 mmol/L той е само 0,3 mV.","<b>NMDA and Mg²⁺.</b> Depolarisation removes the Mg²⁺ block and NMDA adds current exactly when the input is strong. With AMPA blocked and no Mg²⁺ a slow NMDA EPSP of 4.4 mV remains; with Mg²⁺ 1 mmol/L it is only 0.3 mV."),
    L("<b>Задържане.</b> GABA_A и глициновите рецептори намаляват EPSP чрез шунт и хиперполяризация. Посоката зависи от E_Cl: при новороденото NKCC1 държи Cl⁻ в клетката висок и GABA деполяризира.","<b>Inhibition.</b> GABA_A and glycine receptors reduce the EPSP by shunting and hyperpolarisation. The direction depends on E_Cl: in the newborn NKCC1 keeps intracellular Cl⁻ high and GABA depolarises."),
    L("<b>Химична среда.</b> Алкалозата повишава възбудимостта на невроните (гърчове при хипервентилация), ацидозата и хипоксията я потискат (Guyton, гл. 46).","<b>Chemical environment.</b> Alkalosis raises neuronal excitability (seizures on hyperventilation), acidosis and hypoxia depress it (Guyton, ch. 46).")])},
  {h:L("Клиника","Clinical"),
   html:li([
    L("<b>Бензодиазепини</b> (диазепам) — увеличават честотата на отваряне на GABA_A, но само в присъствието на GABA. В модела същият вход, който дава АП, спира на 16,8 mV. <b>Барбитуратите</b> удължават отварянето и във високи дози отварят канала сами, затова са по-опасни.","<b>Benzodiazepines</b> (diazepam) — increase the opening frequency of GABA_A, but only in the presence of GABA. In the model the same input that gives an AP stops at 16.8 mV. <b>Barbiturates</b> prolong the opening and at high doses open the channel on their own, which makes them more dangerous."),
    L("<b>Кетамин, мемантин</b> — блокират пората на NMDA. При 7 синапса и 5 импулса при 100 Hz сумата без NMDA е 19,2 mV и Ca²⁺ не влиза; без блок има АП и 24 fC Ca²⁺ на синапс.","<b>Ketamine, memantine</b> — block the NMDA pore. With 7 synapses and 5 impulses at 100 Hz the sum without NMDA is 19.2 mV and no Ca²⁺ enters; unblocked there is an AP and 24 fC of Ca²⁺ per synapse."),
    L("<b>Ексцитотоксичност при инсулт</b> — без ATP EAAT спира и глутаматът остава в цепката. В модела експозицията расте 4 пъти (33 срещу 8,2 mmol/L·ms), АП са 19 вместо 10, а Ca²⁺ през NMDA е 61 срещу 46 fC; излишният Ca²⁺ уврежда неврона.","<b>Excitotoxicity in stroke</b> — without ATP EAAT stops and glutamate stays in the cleft. In the model exposure rises 4-fold (33 vs 8.2 mmol/L·ms), there are 19 APs instead of 10, and Ca²⁺ through NMDA is 61 vs 46 fC; the excess Ca²⁺ damages the neuron."),
    L("<b>Стрихнин</b> блокира глициновите рецептори, а <b>тетаничният токсин</b> спира освобождаването на глицин и GABA от задръжните интерневрони. Без задържане същият вход дава 4 АП вместо нито един: спастична парализа и гърчове.","<b>Strychnine</b> blocks glycine receptors, and <b>tetanus toxin</b> stops the release of glycine and GABA from inhibitory interneurons. Without inhibition the same input gives 4 APs instead of none: spastic paralysis and convulsions."),
    L("<b>Неонатални гърчове</b> — при деполяризиращ GABA лекарствата, които усилват GABA_A, действат по-слабо.","<b>Neonatal seizures</b> — when GABA is depolarising, drugs that enhance GABA_A work less well.")])}
 ],
 key:[
  L("<b>Един EPSP ≈ 1 mV, до прага са 20 mV:</b> АП възниква само при сумация на много входове.","<b>One EPSP ≈ 1 mV, threshold is 20 mV away:</b> an AP arises only from summation of many inputs."),
  L("<b>Пространствена сумация = много синапси едновременно; времева = един вход с висока честота.</b>","<b>Spatial summation = many synapses at once; temporal = one input at high frequency.</b>"),
  L("<b>AMPA дава бързия EPSP; NMDA иска глутамат и деполяризация</b> (Mg²⁺ блок) и пропуска Ca²⁺.","<b>AMPA gives the fast EPSP; NMDA needs glutamate and depolarisation</b> (Mg²⁺ block) and passes Ca²⁺."),
  L("<b>GABA_A е Cl⁻ канал:</b> задържа главно чрез шунт; бензодиазепините го усилват само при наличен GABA.","<b>GABA_A is a Cl⁻ channel:</b> it inhibits mainly by shunting; benzodiazepines enhance it only when GABA is present."),
  L("<b>EAAT в астроцитите прекратява сигнала;</b> при исхемия глутаматът се натрупва и Ca²⁺ през NMDA убива неврона.","<b>EAAT in astrocytes ends the signal;</b> in ischaemia glutamate accumulates and Ca²⁺ through NMDA kills the neuron.")
 ]
};

// експериментите от spec заменят старите на място; старите отговори се чистят веднъж
try{if(typeof EXP_CS!=="undefined"&&typeof EXP!=="undefined"){EXP_CS.splice(0,EXP_CS.length,...EXP);
  if(typeof store!=="undefined"&&!store.get("exp_chemsyn_v2",0)){store.set("exp_chemsyn",{});store.set("exp_chemsyn_v2",1)}}}catch(e){console.error(e)}
// EN: текстовете на стария изглед и на STG_CS са в en.js; тук е само заглавието на раздела (по SYLLABUS)
{const TT="Химичен синапс (ЦНС): EPSP, IPSP, сумация — PhysioNova";
 Object.assign(EN,{[TT]:"Chemical synapse (CNS): EPSP, IPSP, summation — PhysioNova"});
 // i18n.js помни липсващия превод отпреди зареждането на този файл, затова заглавието се поправя пряко (като в synapse.js)
 const fix=()=>{if(document.title===TT&&T_(book.title)!==book.title)document.title=EN[TT]};
 try{const te=document.querySelector("title");if(te&&window.MutationObserver)new MutationObserver(fix).observe(te,{childList:true,characterData:true,subtree:true});fix()}catch(e){}}
// view е обвивка: първо вика стария viewChemSyn, после добавя картата; stage не се подава → STAGES.chemsyn (STG_CS) остава
// EN за текстовете на старите сцени (събрани с __HARVEST)
Object.assign(EN,{"<i class=\"dot\" style=\"background:#b197fc\"></i>глутамат": "<i class=\"dot\" style=\"background:#b197fc\"></i>glutamate", "<i class=\"box\" style=\"background:#c2255c\"></i>NMDA рецептор (GluN1/GluN2)": "<i class=\"box\" style=\"background:#c2255c\"></i>NMDA receptor (GluN1/GluN2)", "<i class=\"box\" style=\"background:#339af0\"></i>EAAT (астроцит)": "<i class=\"box\" style=\"background:#339af0\"></i>EAAT (astrocyte)", "<i class=\"box\" style=\"background:#ff8787\"></i>врата на канала": "<i class=\"box\" style=\"background:#ff8787\"></i>channel gate", "<i style=\"background:#74c0fc;width:10px;height:10px;border-radius:50%\"></i>глутамат": "<i style=\"background:#74c0fc;width:10px;height:10px;border-radius:50%\"></i>glutamate", "<i style=\"background:#C8102E\"></i>мембранен потенциал (аксонно хълмче)": "<i style=\"background:#C8102E\"></i>membrane potential (axon hillock)", "<i class=\"dot\" style=\"background:#1c7ed6\"></i>медиатор": "<i class=\"dot\" style=\"background:#1c7ed6\"></i>transmitter", "<i class=\"dot\" style=\"background:#0c8599\"></i>G-белтък (α)": "<i class=\"dot\" style=\"background:#0c8599\"></i>G protein (α)", "2. AMPA рецепторите се отварят → Na⁺ навлиза": "2. AMPA receptors open → Na⁺ enters", "3. NMDA: свързан, но запушен от Mg²⁺": "3. NMDA: bound, but plugged by Mg²⁺", "3. NMDA — блок от Mg²⁺": "3. NMDA — Mg²⁺ block", "4. Деполяризация → Mg²⁺ излиза → Ca²⁺ навлиза": "4. Depolarization → Mg²⁺ leaves → Ca²⁺ enters", "4. Mg²⁺ излиза, Ca²⁺ навлиза": "4. Mg²⁺ leaves, Ca²⁺ enters", "Химичен синапс (ЦНС): EPSP, IPSP, сумация — PhysioNova": "Chemical synapse (CNS): EPSP, IPSP, summation — PhysioNova", "Стойностите са от Guyton, гл. 46, и от модела на темата:": "The values are from Guyton, ch. 46, and from the topic's model:", "Възбуден (глутаматергичен) синапс:": "Excitatory (glutamatergic) synapse:", "Пространствена сумация = много синапси едновременно; времева = един вход с висока честота.": "Spatial summation = many synapses at once; temporal = one input at high frequency.", "<b>Покой.</b> Избери брой синапси, импулси и честота и натисни „Стимулирай“.": "<b>Rest.</b> Choose the number of synapses, impulses and frequency, then press “Stimulate”.", "време от освобождаването: <b>0,3 ms</b> → каналът вече е отворен": "time from release: <b>0.3 ms</b> → the channel is already open", "след <b>≈ 5 ms</b> всичко е свършило": "after <b>≈ 5 ms</b> it is all over", "Vₘ <b>-# mV</b> · Mg²⁺ излиза · Ca²⁺ влиза": "Vₘ <b>-# mV</b> · Mg²⁺ leaves · Ca²⁺ enters", "Синапсът в ЦНС не предава сигнала едно към едно, както нервно-мускулният. Той <b>пресмята</b>: невронът събира възбудните и задръжните входове и изпраща акционен потенциал само ако сборът в аксонното хълмче стигне прага.": "A CNS synapse does not relay the signal one-to-one like the neuromuscular one. It <b>computes</b>: the neuron sums its excitatory and inhibitory inputs and fires an action potential only if the sum at the axon hillock reaches threshold.", "Предаването е химично: медиаторът се освобождава от пресинаптичното окончание, пресича цепка от около 20 nm и отваря йонни канали в постсинаптичната мембрана. Основният възбуден медиатор в мозъка е <b>глутаматът</b>, основният задръжен е <b>GABA</b> (в гръбначния мозък и глицинът).": "Transmission is chemical: the transmitter is released from the presynaptic terminal, crosses a cleft of about 20 nm and opens ion channels in the postsynaptic membrane. The main excitatory transmitter in the brain is <b>glutamate</b>, the main inhibitory one is <b>GABA</b> (and glycine in the spinal cord).", "<b>Задръжен (GABA-ергичен) синапс:</b> GABA отваря <b>GABA_A</b> — канал за Cl⁻. Тъй като E_Cl (−70 mV) е близо до покоя, IPSP е малък, но отворената Cl⁻ проводимост „дава на късо“ възбудните токове (<b>шунтиращо задържане</b>). GABA се прибира от GAT-1.": "<b>Inhibitory (GABAergic) synapse:</b> GABA opens <b>GABA_A</b>, a Cl⁻ channel. Because E_Cl (−70 mV) is near rest, the IPSP is small, but the open Cl⁻ conductance “short-circuits” the excitatory currents (<b>shunting inhibition</b>). GABA is taken back up by GAT-1.", "Глутаматът се свързва в лиганд-свързващия домен — „мидичката“ се затваря и дърпа спиралите на пората. AMPA каналът се отваря и пропуска Na⁺ навътре (и малко K⁺ навън) → бърз <b>EPSP</b> ≈ 0,5–1 mV на синапс.": "Glutamate binds in the ligand-binding domain — the “clamshell” closes and pulls on the pore helices. The AMPA channel opens and lets Na⁺ in (and a little K⁺ out) → a fast <b>EPSP</b> ≈ 0.5–1 mV per synapse.", "<b>2. Медиаторът дифундира през цепката</b> и се свързва с рецепторите. Глутамат: AMPA пропуска Na⁺ (бърз EPSP), NMDA пропуска Na⁺ и Ca²⁺, само ако Mg²⁺ (бялото топче) е изгонен от деполяризацията. GABA: GABA_A пропуска Cl⁻ (IPSP). Глутаматът се отстранява от астроцитните транспортери EAAT.": "<b>2. The transmitter diffuses across the cleft</b> and binds the receptors. Glutamate: AMPA lets Na⁺ through (fast EPSP), NMDA lets Na⁺ and Ca²⁺ through, but only if Mg²⁺ (the white ball) has been driven out by depolarization. GABA: GABA_A lets Cl⁻ through (IPSP). Glutamate is removed by the astrocytic EAAT transporters.", "<b>3. Интеграция:</b> EPSP и IPSP се сумират пространствено и времево и затихват с τ ≈ 15 ms. Ако в аксонното хълмче се достигне прагът, възниква АП.": "<b>3. Integration:</b> EPSPs and IPSPs sum spatially and temporally and decay with τ ≈ 15 ms. If threshold is reached at the axon hillock, an AP arises.", "NMDA рецепторът (GluN1 + GluN2) също свързва глутамат (и ко-агонист глицин/D-серин), но при потенциал на покой пората му е запушена от <b>Mg²⁺</b>, привлечен от отрицателния заряд вътре. Затова при единичен слаб стимул NMDA почти не провежда.": "The NMDA receptor (GluN1 + GluN2) also binds glutamate (and the co-agonist glycine/D-serine), but at rest its pore is plugged by <b>Mg²⁺</b>, drawn in by the negative charge inside. So with a single weak stimulus NMDA barely conducts.", "При силна или повтаряща се стимулация AMPA токовете деполяризират шипа и Mg²⁺ се изтласква от пората. NMDA пропуска Na⁺ и <b>Ca²⁺</b>. Ca²⁺ активира CaMKII, който вгражда още AMPA рецептори → <b>дълготрайна потенциация (LTP)</b> — клетъчната основа на паметта. NMDA изисква едновременно глутамат и деполяризация.": "With strong or repeated stimulation the AMPA currents depolarize the spine and Mg²⁺ is expelled from the pore. NMDA now passes Na⁺ and <b>Ca²⁺</b>. Ca²⁺ activates CaMKII, which inserts more AMPA receptors → <b>long-term potentiation (LTP)</b>, the cellular basis of memory. NMDA requires glutamate and depolarization together."});
zRegister(ID,{name:L("Химичен синапс в ЦНС","Chemical synapse in the CNS"),view,book,tests,gl,en:EN});
})();
