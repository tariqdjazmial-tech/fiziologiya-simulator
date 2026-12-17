/* ===== volreg: Регулация на обема и осмолалитета (ADH, РААС) — модел, изглед, урок, тест, речник =====
   Спецификация: design/topics/volreg/spec.json. Guyton & Hall 14 изд., гл. 19, 25, 28–30; Boron & Boulpaep гл. 40; Robertson 1982.
   Основа: vrInit, vrDer, vrKid, vrStep, VR_EV от js/blood-renal.js (664–688); tubCalc (532–542) е дословен.
   Промени спрямо стария код (проверка от физиолог):
   - плазмата PV е отделна променлива: следва 0,214 от всяка промяна на ECF, а загубата на плазма се попълва с τ = 10 h;
   - ADH* = 0,6·(Posm − 286): при 1 L вода урината пада до ≈ 60–100 mOsm/kg; при SIADH бъбрекът „бяга“ от ADH (≈ 650 mOsm/kg);
   - GFR фактор (MAP/93)²·(ECF/13,5)² върху отделените осмоли и обема урина;
   - ренинът зависи от ECF (доставка на NaCl до macula densa), не от плазмения Na⁺;
   - излишъкът на алдостерон вдига налягането (aldoE^0,095); прагът на жаждата е 295 mOsm/kg;
   - AT1 блокадата (сартан) намалява всички действия на Ang II; началното състояние е калибрирано в равновесие при 1,9 L и 120 mmol Na⁺ на ден.
   Времето е в минути. Хормоните ren, ang, aldo, anp са относителни единици (при показване се делят на референцията s.ref). */
(function(){
"use strict";
const ID="volreg";
const UNA0=0.1,SIADH_RESP=0.35,PV_TAU=600,THIRST_OSM=295,THIRST_BV=4.55;   // калибриране на натриурезата; „бягство“ от ADH при SIADH; min; mOsm/kg; L
const AT1_BLOCK=0.12;   // дял свободни AT1 рецептори при сартан (както остатъчният Ang II при ACE инхибитор)
function tubCalc(p){// p:{adh 0–1 (≈ 0–10 pg/mL), resp, tal, dct, enac, aldo, vr, urea, load}
  const ae=p.adh*p.resp,G=p.tal*(0.55+0.45*Math.min(1.4,p.urea)*(0.5+0.5*Math.min(1,ae/0.3)))/(0.6+0.4*p.vr)/(0.85+0.15*p.load);
  const Mp=Math.max(300,Math.min(1400,300+900*G));
  const Otal=100+200*(1-p.tal),Odct=Otal-40*p.dct*p.tal,Umin=Math.max(50,Odct*0.55),Umax=0.95*Mp;
  let U=Umin+(Umax-Umin)*(1-Math.exp(-ae/0.35));U+=(320-U)*Math.min(0.8,Math.max(0,p.load-1)*0.35);
  const Sx=0.5*p.load*(1+2*(1-p.tal)+0.5*(1-p.dct)+0.25*(1-p.enac))*(1-0.1*(p.aldo-1));
  const V=Sx*1000/U,Cosm=Sx*1000/290,CH2O=V-Cosm;
  const UNa=Math.max(0.01,0.1*(1+4*(1-p.tal)+1*(1-p.dct)+0.6*(1-p.enac)+0.8*(p.load-1))*(1-0.3*(p.aldo-1)));
  const UK=0.06*Math.pow(p.aldo,0.8)*(1+0.8*(1-p.tal)+0.5*(1-p.dct)+0.3*(p.load-1))*(0.15+0.85*p.enac);
  const fTip=44-22*(Mp-300)/900,Occd=Odct+(300-Odct)*Math.min(1,ae/0.25),fCcd=Math.max(V,fTip*Odct/Occd*0.85);
  return {Mp,Otal,Odct,U,Sx,V,Cosm,CH2O,UNa,UK,fTip,Occd,fCcd,ae}}
const ECF_N=13.62,VOL_W=0.8,MC_P=0.14,K_EXP=4;   // норма на ECF (L); задържан обем за пълния пресорен ефект (L); степен на алдостерона; чувствителност на секрецията на K⁺ към плазмения K⁺
function vrInit(){return {t:0,TBW:42.08,NaE:1977,PV:2.916,RBC:2.0,ICFos:8260,ADH:2.69,K:4.14,ren:1.066,ang:1.066,aldo:1.028,aldoE:1.028,anp:0.951,q:[],inW:0,inNa:0,outW:0,outNa:0,V:0.72,U:623,UNa:0.0833}}
function vrDer(s,o){const Posm=(s.ICFos+2*s.NaE)/s.TBW,ECF=2*s.NaE/Posm,ICF=s.ICFos/Posm,PV=s.PV,BV=PV+s.RBC,Na=(Posm-10)/2;
  const angA=o.arb?AT1_BLOCK*s.ang:s.ang;   // Ang II, който реално действа през AT1 (сартан: рецепторът е блокиран)
  // налягане: обем × Ang II × минералкортикоиден излишък. Алдостеронът вдига налягането само доколкото е задържан обем
  // (G&H гл. 78: след ↑ на ECF с 5–15 %), затова хипертонията идва след задържането на Na⁺, а не преди него
  const volx=Math.max(0,Math.min(1,(ECF-ECF_N)/VOL_W));
  const MAP=93*Math.pow(BV/5,0.8)*Math.pow(Math.max(0.05,angA),0.06)*Math.pow(Math.max(1,s.aldoE),MC_P*volx);
  let ADHt=0.6*Math.max(0,Posm-286)+0.6*(Math.exp(Math.max(0,1-BV/5)*12)-1)+0.5*Math.max(0,angA-1)*0.3;   // осмоларен праг 286 mOsm/kg
  if(o.cdi)ADHt=0;if(o.siadh)ADHt=Math.max(ADHt,8);
  // ренин: налягане в аферентната артериола, доставка на NaCl до macula densa (∝ ECF), ANP
  let rent=Math.exp(-(MAP-93)/10)*Math.pow(ECF/13.5,-3)*Math.pow(Math.max(0.2,s.anp),-0.5);
  if(o.ace||o.arb)rent*=1+1.5*Math.min(1,rent);   // отпада късата отрицателна връзка Ang II → AT1 → ЮГ клетки; при потиснат ренин ефектът е по-слаб
  const angt=o.ace?s.ren*0.12:s.ren;let aldt=Math.pow(Math.max(0.02,angA),0.9)*Math.pow(s.K/4.2,2);if(o.conn)aldt=4;if(o.addison)aldt=0.05;
  const anpt=Math.exp(3*(BV/5-1));
  return {Posm,ECF,ICF,PV,BV,Na,MAP,ADHt,rent,angt,aldt,anpt,angA}}
function vrKid(s,o,D){const resp=o.ndi?0.03:o.siadh?SIADH_RESP:1,angE=Math.max(0.05,D.angA);
  const UNa=UNA0*Math.pow(D.MAP/93,4)*Math.pow(D.ECF/14,3)*Math.pow(angE,-0.4)*Math.pow(Math.max(0.03,s.aldoE),-0.6)*Math.pow(Math.max(0.1,s.anp),0.6);
  const T=tubCalc({adh:Math.min(1,s.ADH/10),resp,tal:1,dct:1,enac:1,aldo:Math.max(0.2,Math.min(3,s.aldoE)),vr:1,urea:1,load:1});
  const gf=Math.max(0.05,Math.min(1.3,Math.pow(D.MAP/93,2)*Math.pow(D.ECF/13.5,2)));   // GFR: при хиповолемия се филтрира по-малко
  const Sx=(2*UNa+0.28)*gf,U=Math.max(50,Math.min(1200,T.U)),V=Sx*1000/U;
  const UK=0.06*Math.pow(Math.max(0.03,s.aldoE),0.8)*Math.pow(s.K/4.2,K_EXP)*Math.pow(Math.max(0.3,V/0.8),0.15);return {UNa,U,V,Sx,UK}}
let VR_BASE=null;
function vrBase(){if(VR_BASE)return VR_BASE;const s=vrInit(),D=vrDer(s,{}),K=vrKid(s,{},D);VR_BASE={w:K.V+0.6,na:K.UNa,k:K.UK};return VR_BASE}
function vrStep(s,o,dt){const D=vrDer(s,o),K=vrKid(s,o,D),B=vrBase();
  let w=o.wIn!=null?o.wIn/1.44:B.w,na=o.naIn!=null?o.naIn/1440:B.na;
  s.q=s.q.filter(e=>{const k=Math.min(dt,e.d)/dt;w+=e.w*k;na+=e.na*k;e.d-=dt;return e.d>1e-9});   // последната стъпка дава само остатъка от дозата
  if(o.thirst&&(D.Posm>THIRST_OSM||D.BV<THIRST_BV))w+=6;
  const T0=s.TBW,N0=s.NaE;
  s.TBW=Math.max(25,T0+(w-K.V-0.6)/1000*dt);s.NaE=Math.max(800,N0+(na-K.UNa)*dt);
  // броячите следват реалната промяна: на границата (TBW 25 L, NaE 800 mmol) отделянето не се трупа
  s.inW+=w*dt;s.outW+=w*dt-(s.TBW-T0)*1000;s.inNa+=na*dt;s.outNa+=na*dt-(s.NaE-N0);
  // плазма: дял 0,214 от всяка промяна на ECF + бавно транскапилярно попълване след загуба на плазма (τ = 10 h)
  const E1=2*s.NaE/((s.ICFos+2*s.NaE)/s.TBW);
  s.PV+=0.214*(E1-D.ECF);s.PV+=(0.214*E1-s.PV)*Math.min(1,dt/PV_TAU);s.PV=Math.max(0.8,s.PV);
  const r=(x,tg,tau)=>x+(tg-x)*Math.min(1,dt/tau);
  s.K=Math.max(1.5,Math.min(9,s.K+(B.k-K.UK)*dt/250));s.ADH=r(s.ADH,D.ADHt,3);s.ren=r(s.ren,D.rent,10);s.ang=r(s.ang,D.angt,2);s.aldo=r(s.aldo,D.aldt,25);s.aldoE=r(s.aldoE,s.aldo,60);s.anp=r(s.anp,D.anpt,5);
  s.UK=K.UK;s.V=K.V;s.U=K.U;s.UNa=K.UNa;s.t+=dt;return D}
const VR_EV={water:{n:"Изпий 1 L вода",f:s=>s.q.push({w:100,na:0,d:10})},saline:{n:"1 L физиологичен разтвор i.v.",f:s=>s.q.push({w:100,na:15.4,d:10})},salt:{n:"Солена храна (9 g сол)",f:s=>s.q.push({w:0,na:15.4,d:10})},
 hyper:{n:"500 mL 3 % NaCl i.v.",f:s=>s.q.push({w:50,na:25.6,d:10})},
 // кръвозагуба 1 L: 0,4 L еритроцити + 0,6 L плазма (изотонична); хематокритът в първите часове не се променя
 bleed:{n:"Кръвозагуба 1 L",f:s=>{s.RBC-=0.4;const P=(s.ICFos+2*s.NaE)/s.TBW;s.TBW-=0.6;s.NaE-=0.6*P/2;s.PV-=0.6}},sweat:{n:"Изпотяване 2 L (2 h)",f:s=>s.q.push({w:-16.7,na:-0.42,d:120})}};
// ---- договор на модела ----
// параметри: wIn L/24 h (прием на вода), naIn mmol/24 h (прием на Na⁺), thirst 0/1 (жажда и пиене),
// cond: "" | siadh | cdi | ndi | conn | addison | ace | arb (заболяване), rx: "" | ace | arb (лекарство върху заболяването), ev: еднократно събитие при t = 0
const COND=["siadh","cdi","ndi","conn","addison"];
const opts=p=>{const o={thirst:!!p.thirst,wIn:p.wIn,naIn:p.naIn};COND.forEach(c=>o[c]=p.cond===c);o.ace=p.cond==="ace"||p.rx==="ace";o.arb=p.cond==="arb"||p.rx==="arb";return o};
const M={
 params0:()=>({wIn:1.9,naIn:120,thirst:0,cond:"",ev:"",rx:""}),
 // уравновесяване 300 min без заболяване и без лекарство; s.ref = хормоните при норма (за renN, angN, aldoN, anpN)
 init(p){const s=vrInit(),o0=opts(Object.assign({},p,{cond:"",rx:""}));for(let i=0;i<600;i++)vrStep(s,o0,0.5);
   s.ref={ren:s.ren,ang:s.ang,aldo:s.aldo,anp:s.anp};s.t=0;s.inW=s.outW=s.inNa=s.outNa=0;if(p.ev&&VR_EV[p.ev])VR_EV[p.ev].f(s);return s},
 step(s,p,dt){vrStep(s,opts(p),dt);return s},                       // dt в минути
 event(s,k){if(VR_EV[k])VR_EV[k].f(s);return s},                    // вода, разтвор, сол, кръвозагуба, пот
 derived(s,p){const o=opts(p),D=vrDer(s,o),r=s.ref,th=(o.thirst&&(D.Posm>THIRST_OSM||D.BV<THIRST_BV))?1:0;
   return Object.assign(D,{ISF:D.ECF-D.PV,Hct:s.RBC/D.BV,                                   // L; дял
     renN:s.ren/r.ren,angN:s.ang/r.ang,aldoN:s.aldo/r.aldo,aldoEN:s.aldoE/r.aldo,anpN:s.anp/r.anp,   // × норма
     angEffN:D.angA/r.ang,at1Block:o.arb?1:0,aceBlock:o.ace?1:0,                            // ефект на Ang II през AT1 (× норма); блокади 0/1
     Vday:s.V*1.44,UNaDay:s.UNa*1440,UKDay:s.UK*1440,                                       // L/24 h; mmol/24 h
     aqp2:Math.max(0,Math.min(1,Math.min(1,s.ADH/10)*(o.ndi?0.03:o.siadh?SIADH_RESP:1)/0.6)),                  // дял вградени AQP2 (0–1)
     wInEff:(o.wIn!=null?o.wIn:1.9)+th*8.64,thirstOn:th})}};                                // L/24 h; 0/1
(window.__M=window.__M||{})[ID]=M;
if(typeof document==="undefined"||typeof zRegister!=="function"||typeof mkSim!=="function")return;   // Node: само моделът

// ====================== БРАУЗЪР ======================
const T_=x=>(window.T?window.T(x):x),EN=(window.__EN=window.__EN||{}),L=(bg,en)=>{if(en)EN[bg]=en;return bg};
const f=(v,d)=>(Number.isFinite(v)?(typeof fmt==="function"?fmt(v,d):v.toFixed(d)):"—").replace("-","−");
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const COL={h2o:"#99e9f2",na:"#f76707",k:"#7950f2",adh:"#c2566b",ren:"#0c8599",ang:"#e03131",aldo:"#ae3ec9",anp:"#1c7ed6",icf:"#4263eb",isf:"#748ffc",pv:"#e03131",ur:"#495057"};

// ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
const S=(window.__S=window.__S||{})[ID]={p:M.params0(),s:null,rx:"",last:""};
S.s=M.init(S.p);
const D_=()=>M.derived(S.s,S.p);

const PRE={
 norm:{n:L("Без заболяване","No disorder"),set:{},info:L("Две отделни системи. Осмолалитетът се пази от ADH и жаждата: те управляват водата. Обемът се пази от РААС, ANP и налягането: те управляват Na⁺. Количеството Na⁺ определя обема на извънклетъчната течност, а водата определя концентрацията на Na⁺.","Two separate systems. Osmolality is guarded by ADH and thirst: they control water. Volume is guarded by the RAAS, ANP and pressure: they control Na⁺. The amount of Na⁺ sets extracellular fluid volume, and water sets the Na⁺ concentration.")},
 dehyd:{n:L("Дехидратация","Dehydration"),set:{wIn:0.5},info:L("Общият прием на вода е само 0,5 L на ден (почти без пиене). Губи се вода, осмолалитетът и Na⁺ растат, клетките се свиват. ADH се покачва към максимума и урината става ≈ 1100 mOsm/kg при ≈ 0,5 L на ден: това е задължителният обем урина.","Total water intake is only 0.5 L per day (almost no drinking). Water is lost, osmolality and Na⁺ rise, and the cells shrink. ADH climbs towards its maximum and urine reaches ≈ 1100 mOsm/kg at ≈ 0.5 L per day: this is the obligatory urine volume.")},
 bleed:{n:L("Кръвозагуба","Haemorrhage"),set:{},ev:"bleed",info:L("Загуба на 1 L кръв: 0,6 L плазма и 0,4 L еритроцити. Осмолалитетът и хематокритът в първите часове не се променят, но обемът и налягането падат. Плазмата се попълва от интерстиция за часове. Ренинът, Ang II и алдостеронът растат, ANP пада, а ADH се отделя от обемния стимул. Включи жаждата: ако се пие само вода, Na⁺ пада.","Loss of 1 L of blood: 0.6 L of plasma and 0.4 L of red cells. Osmolality and haematocrit do not change in the first hours, but volume and pressure fall. Plasma is refilled from the interstitium over hours. Renin, Ang II and aldosterone rise, ANP falls, and ADH is released by the volume stimulus. Switch thirst on: if only water is drunk, Na⁺ falls.")},
 siadh:{n:L("SIADH","SIADH"),set:{wIn:3},cond:"siadh",info:L("ADH остава висок въпреки ниския осмолалитет. При прием 3 L вода на ден водата се задържа и Na⁺ пада бавно. Урината остава неподходящо концентрирана (≈ 650 mOsm/kg). Обемът на извънклетъчната течност расте малко и няма отоци, защото ANP и налягането поддържат натриурезата.","ADH stays high despite the low osmolality. With 3 L of water a day, water is retained and Na⁺ falls slowly. The urine stays inappropriately concentrated (≈ 650 mOsm/kg). Extracellular volume rises only slightly and there is no oedema, because ANP and pressure keep natriuresis going.")},
 cdi:{n:L("Централен безвкусен диабет","Central diabetes insipidus"),set:{},cond:"cdi",info:L("Липсва ADH и се отделят ≈ 10 L разредена урина на ден. Без пиене Na⁺ расте бързо. Включи жаждата и сравни: пиенето почти покрива загубата.","ADH is absent and ≈ 10 L of dilute urine is passed per day. Without drinking, Na⁺ rises fast. Switch thirst on and compare: drinking almost covers the loss.")},
 conn:{n:L("Синдром на Conn","Conn's syndrome"),set:{},cond:"conn",info:L("Първичен хипералдостеронизъм: Na⁺ се задържа, а K⁺ се губи. За 2–3 дни обемът расте с ≈ 0,5 L; после по-високото налягане връща натриурезата към приема (алдостероново бягство). Налягането е с ≈ 8 mmHg по-високо, ренинът е потиснат, K⁺ пада.","Primary hyperaldosteronism: Na⁺ is retained and K⁺ is lost. Over 2–3 days volume rises by ≈ 0.5 L; the higher pressure then brings natriuresis back to intake (aldosterone escape). Pressure is ≈ 8 mmHg higher, renin is suppressed and K⁺ falls.")},
 ndi:{n:L("Нефрогенен безвкусен диабет","Nephrogenic diabetes insipidus"),set:{},cond:"ndi",info:L("ADH е висок, но бъбрекът не отговаря: V2 рецепторът или аквапорин-2 не работят. Урината е много и разредена, както при централната форма, но десмопресинът не помага. Включи жаждата, за да се запази Na⁺.","ADH is high, but the kidney does not respond: the V2 receptor or aquaporin-2 does not work. The urine is copious and dilute, as in the central form, but desmopressin does not help. Switch thirst on to keep Na⁺ normal.")},
 addison:{n:L("Адисонова болест","Addison's disease"),set:{},cond:"addison",info:L("Без алдостерон Na⁺ се губи с урината, обемът и налягането падат, а K⁺ се задържа. Ренинът е висок. Na⁺ в плазмата пада, защото ниският обем отделя ADH; при болните липсата на кортизол допълнително засилва ADH.","Without aldosterone Na⁺ is lost in the urine, volume and pressure fall, and K⁺ is retained. Renin is high. Plasma Na⁺ falls because low volume releases ADH; in patients the lack of cortisol increases ADH further.")}
};
const INFO={
 water:L("1 L вода: осмолалитетът пада с няколко mOsm/kg и осморецепторите спират ADH за минути. Следва водна диуреза с разредена урина. Обемът почти не се променя, защото 2/3 от водата отива в клетките.","1 L of water: osmolality falls by a few mOsm/kg and the osmoreceptors shut off ADH within minutes. A water diuresis with dilute urine follows. Volume hardly changes, because 2/3 of the water enters the cells."),
 saline:L("1 L 0,9 % NaCl остава в извънклетъчната течност: обемът расте, осмолалитетът не. ADH почти не се променя. Ренинът, Ang II и алдостеронът спадат, ANP расте и Na⁺ с водата се отделят за часове.","1 L of 0.9 % NaCl stays in the extracellular fluid: volume rises, osmolality does not. ADH hardly changes. Renin, Ang II and aldosterone fall, ANP rises, and Na⁺ with water is excreted over hours."),
 salt:L("9 g сол без вода: осмолалитетът расте, водата излиза от клетките, ADH се покачва. Без пиене Na⁺ в плазмата остава висок. С жажда водата се задържа, обемът расте, РААС се потиска и следва натриуреза.","9 g of salt without water: osmolality rises, water leaves the cells and ADH climbs. Without drinking, plasma Na⁺ stays high. With thirst, water is retained, volume rises, the RAAS is suppressed and natriuresis follows."),
 hyper:L("500 mL 3 % NaCl: хипертоничният разтвор изтегля вода от клетките. Извънклетъчният обем расте, вътреклетъчният намалява, Na⁺ и ADH се покачват. Използва се при мозъчен оток и тежка хипонатриемия.","500 mL of 3 % NaCl: the hypertonic solution draws water out of the cells. Extracellular volume rises, intracellular volume falls, and Na⁺ and ADH climb. It is used for cerebral oedema and severe hyponatraemia."),
 severe:L("Внимание: Na⁺ над 170 mmol/L е несъвместим с живота без лечение. Моделът не описва мозъчните увреждания и шока; дай вода или включи жаждата.","Warning: Na⁺ above 170 mmol/L is not compatible with life without treatment. The model does not describe brain injury or shock; give water or switch thirst on."),
 sweat:L("Потта е хипотонична: губи се повече вода, отколкото сол. Осмолалитетът и Na⁺ растат, обемът намалява. ADH и жаждата се включват силно, РААС също.","Sweat is hypotonic: more water than salt is lost. Osmolality and Na⁺ rise and volume falls. ADH and thirst are strongly activated, and so is the RAAS."),
 ace:L("ACE инхибитор: Ang I не се превръща в Ang II. Ang II и алдостеронът спадат, налягането пада, натриурезата расте. Ренинът се покачва, защото отпада обратната връзка. K⁺ се покачва леко.","ACE inhibitor: Ang I is not converted to Ang II. Ang II and aldosterone fall, pressure falls and natriuresis rises. Renin climbs because the feedback is lost. K⁺ rises slightly."),
 arb:L("Сартан: AT1 рецепторът е блокиран. Ренинът и Ang II в кръвта се покачват, но Ang II не действа: алдостеронът и налягането спадат, натриурезата расте, K⁺ се покачва леко. Картината е като при ACE инхибитор, но с висок Ang II.","Sartan: the AT1 receptor is blocked. Renin and circulating Ang II rise, but Ang II cannot act: aldosterone and pressure fall, natriuresis rises and K⁺ rises slightly. The picture resembles an ACE inhibitor, but with high Ang II."),
 thirst:L("Жаждата е включена: хипоталамусът отчита висок осмолалитет или нисък обем и човекът пие ≈ 6 mL/min (прагът е ≈ 295 mOsm/kg).","Thirst is on: the hypothalamus senses high osmolality or low volume and the person drinks ≈ 6 mL/min (the threshold is ≈ 295 mOsm/kg)."),
 hypoNa:L("Хипонатриемия: водата навлиза в клетките и те набъбват. Опасен е мозъчният оток.","Hyponatraemia: water enters the cells and they swell. The danger is cerebral oedema."),
 hyperNa:L("Хипернатриемия: водата излиза от клетките и те се свиват. Жаждата е най-силната защита.","Hypernatraemia: water leaves the cells and they shrink. Thirst is the strongest defence."),
 hypoK:L("Хипокалиемия: алдостеронът засилва секрецията на K⁺ в събирателния канал.","Hypokalaemia: aldosterone increases K⁺ secretion in the collecting duct."),
 ok:L("Балансът е близо до равновесие: бъбрекът отделя толкова вода и Na⁺, колкото се приемат.","The balance is close to steady state: the kidney excretes as much water and Na⁺ as is taken in.")
};
const full=p=>{const v=PRE[p.pre]||PRE.norm;return {wIn:p.wIn!=null?p.wIn:1.9,naIn:p.naIn!=null?p.naIn:120,thirst:p.thirst?1:0,cond:v.cond||"",ev:"",rx:S.rx}};

// ---------- ИЗГЛЕД ----------
const SL=[
 {k:"wIn",label:L("Прием на вода","Water intake"),min:0.5,max:6,step:0.1,value:1.9,d:1,unit:"L/24 h",hint:L("пиене, храна и метаболитна вода","drink, food and metabolic water")},
 {k:"naIn",label:L("Прием на Na⁺","Na⁺ intake"),min:20,max:400,step:5,value:120,unit:"mmol/24 h",hint:L("17 mmol Na⁺ = 1 g сол","17 mmol Na⁺ = 1 g of salt")},
 {k:"thirst",label:L("Жажда и пиене","Thirst and drinking"),min:0,max:1,step:1,value:0,show:v=>T_(v?L("включена","on"):L("изключена","off")),hint:L("пие при осмолалитет над 295 mOsm/kg или кръвен обем под 4,55 L","drinks when osmolality exceeds 295 mOsm/kg or blood volume is below 4.55 L")},
 {k:"sp",label:L("Скорост на времето","Time speed"),min:1,max:60,step:1,value:5,unit:"min/s",hint:L("минути от модела за 1 секунда","model minutes per second")}
];
const EV={
 water:{l:L("Вода 1 L","Water 1 L"),f:()=>{M.event(S.s,"water");S.last="water"}},
 saline:{l:L("0,9 % NaCl 1 L","0.9 % NaCl 1 L"),f:()=>{M.event(S.s,"saline");S.last="saline"}},
 salt:{l:L("Сол 9 g","Salt 9 g"),f:()=>{M.event(S.s,"salt");S.last="salt"}},
 hyper:{l:L("3 % NaCl 500 mL","3 % NaCl 500 mL"),f:()=>{M.event(S.s,"hyper");S.last="hyper"}},
 sweat:{l:L("Пот 2 L","Sweat 2 L"),f:()=>{M.event(S.s,"sweat");S.last="sweat"}},
 ace:{l:L("ACE инхибитор","ACE inhibitor"),f:()=>{S.rx=S.rx==="ace"?"":"ace";syncRx()}},
 arb:{l:L("Сартан (ARB)","Sartan (ARB)"),f:()=>{S.rx=S.rx==="arb"?"":"arb";syncRx()}}
};
function syncRx(){["ace","arb"].forEach(k=>{const b=document.querySelector(`[data-ev="${k}"]`);if(b){b.classList.toggle("primary",S.rx===k);b.setAttribute("aria-pressed",S.rx===k?"true":"false")}})}
const TX={
 icf:L("в клетките","in cells"),isf:L("интерстиций","interstitium"),pv:L("плазма","plasma"),norm:L("пунктир: норма","dashed: normal"),
 comp:L("Телесни течности, L","Body fluids, L"),horm:L("Хормони","Hormones"),bal:L("Баланс за 24 h","24-h balance"),
 ren:L("ренин","renin"),ang:L("Ang II","Ang II"),aldo:L("алдостерон","aldosterone"),
 wi:L("вода: прием","water: intake"),wo:L("вода: отделяне","water: output"),ni:L("Na⁺: прием","Na⁺: intake"),no:L("Na⁺: урина","Na⁺: urine"),
 ur:L("Урина","Urine"),at1:L("AT1 блокиран","AT1 blocked"),aceb:L("ACE блокиран","ACE blocked"),hrs:L("часове","hours"),ecfL:L("извънклетъчна течност, L","extracellular fluid, L"),urF:L("урина, mL/min","urine, mL/min"),xn:L("хормони, × норма","hormones, × normal")
};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function mix(a,b,u){const A=hex(a),B=hex(b);return "rgb("+A.map((x,i)=>Math.round(x+(B[i]-x)*u)).join(",")+")"}
function draw(g){
  const d=D_(),s=S.s,ink=css("--ink"),mu=css("--muted"),ln=css("--line");
  // 1) трите компартмента (височина ∝ обема), пунктир = норма
  Z.T(g,16,18,T_(TX.comp),{a:"left",fs:12.5,w:700});
  const sc=6.2,by=262,bw=54,bx=20;
  const bar=(i,v,n,col,lab)=>{const x=bx+i*(bw+14),h=cl(v,0,36)*sc;g.globalAlpha=0.42;g.fillStyle=col;g.fillRect(x,by-h,bw,h);g.globalAlpha=1;g.strokeStyle=col;g.lineWidth=1.5;g.strokeRect(x,by-h,bw,h);
    g.strokeStyle=mu;g.lineWidth=1.2;g.setLineDash([4,3]);g.beginPath();g.moveTo(x-3,by-n*sc);g.lineTo(x+bw+3,by-n*sc);g.stroke();g.setLineDash([]);
    Z.T(g,x+bw/2,by-Math.max(h,n*sc)-8,f(v,1)+" L",{fs:12.5,w:700,c:ink});Z.T(g,x+bw/2,by+15,T_(lab),{fs:11.5,c:mu})};
  bar(0,d.ICF,28.5,COL.icf,TX.icf);bar(1,d.ISF,10.7,COL.isf,TX.isf);bar(2,d.PV,2.9,COL.pv,TX.pv);
  Z.T(g,16,294,T_(TX.norm),{a:"left",fs:11,c:mu});
  // 2) хормони
  const hx=246,hw=170;Z.T(g,hx,18,T_(TX.horm),{a:"left",fs:12.5,w:700});
  const hb=(i,lab,fr,col,val)=>Z.bar(g,hx,52+i*44,hw,fr,col,lab,val);
  hb(0,"ADH",s.ADH/12,COL.adh,f(s.ADH,1)+" pg/mL");
  hb(1,T_(TX.ren),d.renN/4,COL.ren,"× "+f(d.renN,2));
  hb(2,T_(d.aceBlock?TX.aceb:d.at1Block?TX.at1:TX.ang),d.angN/4,COL.ang,"× "+f(d.angN,2));
  hb(3,T_(TX.aldo),d.aldoN/4,COL.aldo,"× "+f(d.aldoN,2));
  hb(4,"ANP",d.anpN/2,COL.anp,"× "+f(d.anpN,2));
  // 3) урина и баланс
  const ux=452;Z.T(g,ux,18,T_(TX.bal),{a:"left",fs:12.5,w:700});
  const wb=(i,lab,v,mx,col,u)=>Z.bar(g,ux,52+i*44,172,v/mx,col,lab,f(v,v<20?1:0)+" "+u);
  wb(0,T_(TX.wi),d.wInEff,12,COL.h2o,"L");wb(1,T_(TX.wo),d.Vday+0.86,12,COL.anp,"L");
  wb(2,T_(TX.ni),S.p.naIn,400,COL.na,"mmol");wb(3,T_(TX.no),d.UNaDay,400,COL.na,"mmol");
  // цвят на урината по осмолалитета: 50 → светлосин, 1200 → тъмно синьо-виолетов
  const uu=cl((s.U-50)/1150,0,1);Z.box(g,ux,222,172,40,mix("#99e9f2","#3b3f9e",uu),ln,8,1.5,0.9);
  Z.T(g,ux+86,247,T_(TX.ur)+": "+f(s.U,0)+" mOsm/kg",{fs:12.5,w:700,c:uu>0.45?"#ffffff":"#1d1d1f"});
}
function stats(){
  const d=D_(),s=S.s;syncRx();
  return [[L("Na⁺ в плазмата, mmol/L","Plasma Na⁺, mmol/L"),f(d.Na,0)],[L("K⁺ в плазмата, mmol/L","Plasma K⁺, mmol/L"),f(s.K,1)],[L("Осмолалитет, mOsm/kg","Osmolality, mOsm/kg"),f(d.Posm,0)],
    [L("Извънклетъчна течност, L","Extracellular fluid, L"),f(d.ECF,1)],[L("Вътреклетъчна течност, L","Intracellular fluid, L"),f(d.ICF,1)],[L("Кръвен обем, L","Blood volume, L"),f(d.BV,2)],
    [L("Средно налягане, mmHg","Mean pressure, mmHg"),f(d.MAP,0)],[L("ADH, pg/mL","ADH, pg/mL"),f(s.ADH,1)],
    [L("Урина, L/24 h","Urine, L/24 h"),f(d.Vday,1)],[L("Урина, mOsm/kg","Urine, mOsm/kg"),f(s.U,0)],
    [L("Na⁺ в урината, mmol/24 h","Urine Na⁺, mmol/24 h"),f(d.UNaDay,0)],[L("K⁺ в урината, mmol/24 h","Urine K⁺, mmol/24 h"),f(d.UKDay,0)],[L("Време, h","Time, h"),f(s.t/60,1)]].map(x=>[T_(x[0]),x[1]]);
}
function note(){
  const d=D_(),s=S.s,a=[];
  if(S.rx)a.push(INFO[S.rx]);else if(S.last&&INFO[S.last])a.push(INFO[S.last]);
  if(d.thirstOn)a.push(INFO.thirst);
  if(d.Na>170)a.unshift(INFO.severe);else if(d.Na<133)a.push(INFO.hypoNa);else if(d.Na>148)a.push(INFO.hyperNa);
  if(s.K<3.5)a.push(INFO.hypoK);
  if(!a.length)a.push(INFO.ok);
  return a.slice(0,2).map(x=>T_(x)).join(" ");
}
const EXP=[
 {q:L("Изпиваш 1 L вода. Кой хормон се променя пръв и най-силно?","You drink 1 L of water. Which hormone changes first and most?"),opts:[L("Алдостеронът","Aldosterone"),L("ADH — спада за минути","ADH — it falls within minutes"),L("Ренинът","Renin")],a:1,set:{pre:"norm",ev:"water"},
  expl:L("Осмолалитетът пада с ≈ 6 mOsm/kg и ADH пада почти до нула. Урината става разредена (≈ 100 mOsm/kg) и обилна. Ренинът и алдостеронът почти не се променят, защото обемът на извънклетъчната течност расте само с ≈ 0,3 L.","Osmolality falls by ≈ 6 mOsm/kg and ADH drops almost to zero. The urine becomes dilute (≈ 100 mOsm/kg) and copious. Renin and aldosterone hardly change, because extracellular volume rises by only ≈ 0.3 L.")},
 {q:L("Вливат се 1 L 0,9 % NaCl. Какво става с ADH?","1 L of 0.9 % NaCl is infused. What happens to ADH?"),opts:[L("Силно се повишава","It rises sharply"),L("Почти не се променя — осмолалитетът е същият","It hardly changes — osmolality is the same"),L("Пада до нула","It falls to zero")],a:1,set:{pre:"norm",ev:"saline"},
  expl:L("Целият литър остава в извънклетъчната течност. Отговарят РААС (↓) и ANP (↑) и Na⁺ се отделя за часове. ADH следи осмолалитета, а той не се променя.","The whole litre stays in the extracellular fluid. The RAAS (↓) and ANP (↑) respond, and Na⁺ is excreted over hours. ADH tracks osmolality, which does not change.")},
 {q:L("След кръвозагуба 1 L осмолалитетът е нормален. Защо ADH се покачва?","After a 1 L haemorrhage osmolality is normal. Why does ADH rise?"),opts:[L("Заради ниския Na⁺","Because of low Na⁺"),L("Барорецепторите отчитат спадналия обем и налягане","The baroreceptors sense the fall in volume and pressure"),L("Заради високия алдостерон","Because of high aldosterone")],a:1,set:{pre:"bleed"},
  expl:L("Обемният стимул отделя ADH при нормален осмолалитет. Едновременно растат ренинът, Ang II и алдостеронът, а ANP пада. Включи жаждата: ако се пие само вода, Na⁺ пада.","The volume stimulus releases ADH at normal osmolality. At the same time renin, Ang II and aldosterone rise and ANP falls. Switch thirst on: if only water is drunk, Na⁺ falls.")},
 {q:L("SIADH с прием 3 L вода на ден: какъв е обемът на извънклетъчната течност?","SIADH with 3 L of water a day: what is the extracellular fluid volume?"),opts:[L("Силно намален","Markedly reduced"),L("Нормален или леко увеличен — без отоци","Normal or slightly increased — no oedema"),L("Огромен, с отоци","Huge, with oedema")],a:1,set:{pre:"siadh"},
  expl:L("Na⁺ пада до ≈ 132 mmol/L за 2 дни, но извънклетъчната течност расте с по-малко от 1 L. Задържаната вода отива главно в клетките, а натриурезата продължава.","Na⁺ falls to ≈ 132 mmol/L in 2 days, but extracellular fluid rises by less than 1 L. The retained water goes mainly into the cells, and natriuresis continues.")},
 {q:L("Централен безвкусен диабет без достъп до вода. Какво става с Na⁺?","Central diabetes insipidus with no access to water. What happens to Na⁺?"),opts:[L("Пада","It falls"),L("Расте — хипернатриемия","It rises — hypernatraemia"),L("Не се променя","It does not change")],a:1,set:{pre:"cdi"},
  expl:L("Без ADH се губят ≈ 10 L разредена урина на ден и Na⁺ надминава 155 mmol/L за половин ден. Включи жаждата и сравни: пиенето почти компенсира загубата.","Without ADH ≈ 10 L of dilute urine is lost per day and Na⁺ exceeds 155 mmol/L within half a day. Switch thirst on and compare: drinking almost compensates for the loss.")},
 {q:L("Синдром на Conn: какво става с K⁺ и ренина?","Conn's syndrome: what happens to K⁺ and renin?"),opts:[L("K⁺ ↑, ренин ↑","K⁺ ↑, renin ↑"),L("K⁺ ↓, ренин ↓","K⁺ ↓, renin ↓"),L("K⁺ ↓, ренин ↑","K⁺ ↓, renin ↑")],a:1,set:{pre:"conn"},
  expl:L("Алдостеронът засилва секрецията на K⁺ през ROMK. Задържаният Na⁺ и алдостеронът повишават налягането, а това потиска ренина. Na⁺ остава нормален заради бягството.","Aldosterone increases K⁺ secretion through ROMK. The retained Na⁺ and aldosterone raise pressure, which suppresses renin. Na⁺ stays normal because of the escape.")}
];
// верният отговор не стои винаги на едно и също място (същата размяна е приложена и в spec.json)
const mv=(q,to)=>{const o=q.opts.slice(),x=o[q.a];o[q.a]=o[to];o[to]=x;q.opts=o;q.a=to};
[1,2,0,2,0,1].forEach((to,i)=>mv(EXP[i],to));
const LEG=[[COL.na,L("Na⁺ в плазмата (mmol/L, лява ос)","plasma Na⁺ (mmol/L, left axis)")],[COL.isf,L("извънклетъчна течност (L, дясна ос)","extracellular fluid (L, right axis)")],[COL.ur,L("урина (mL/min)","urine (mL/min)")],
 [COL.adh,L("ADH (× норма)","ADH (× normal)")],[COL.ren,L("ренин (× норма)","renin (× normal)")],[COL.ang,L("Ang II (× норма)","Ang II (× normal)")],[COL.aldo,L("алдостерон (× норма)","aldosterone (× normal)")],[COL.anp,L("ANP (× норма)","ANP (× normal)")]];
const ser=(hist,now,i,color,dash)=>({x:hist.map(h=>(h[1]-now)/60),y:hist.map(h=>h[i]),color,width:2.2,dash});
const win=(hist,now)=>-Math.max(1,Math.min(24,hist.length?(now-hist[0][1])/60:1));
const ADH0=2.7;   // норма на ADH, pg/mL (spec.json)
const rng=(hist,i,lo,hi,st)=>{let a=lo,b=hi;hist.forEach(h=>{if(h[i]<a)a=h[i];if(h[i]>b)b=h[i]});return [Math.floor(a/st)*st,Math.ceil(b/st)*st]};
const top=(hist,ix,lo,st)=>Math.max(lo,Math.ceil(Math.max(0,...hist.map(h=>Math.max(...ix.map(i=>h[i]))))/st)*st);

function view(main){
  S.rx="";S.last="";S.p=M.params0();S.s=M.init(S.p);
  mkSim(main,{key:ID,h2:L("Регулация на обема и осмолалитета (ADH, РААС)","Regulation of volume and osmolality (ADH, RAAS)"),
    lead:L("Цялото тяло като затворен модел: вода и Na⁺ в клетките и извън тях, осморецептори и ADH, ренин, ангиотензин и алдостерон, предсърден натриуретичен пептид. Дай вода, разтвор или лекарство, избери заболяване и гледай как бъбрекът връща равновесието.","The whole body as a closed model: water and Na⁺ inside and outside the cells, osmoreceptors and ADH, renin, angiotensin and aldosterone, atrial natriuretic peptide. Give water, a solution or a drug, pick a disorder and watch the kidney restore the balance."),
    ch:300,cw:640,speed:1,dtmax:1,sl:SL,pre:PRE,ev:EV,exp:EXP,
    // пресетът започва от уравновесена норма; заболяването, приемът и събитието действат от t = 0
    init:p=>{S.rx="";S.last="";S.p=full(p);S.s=M.init(Object.assign(M.params0(),{ev:(PRE[p.pre]||{}).ev||""}));syncRx();return S.s},
    step(s,p,dt){if(!(dt>0))return;S.p=full(p);const m=Math.min(dt,0.1)*(p.sp||5),n=Math.max(1,Math.ceil(m/0.25));for(let i=0;i<n;i++)M.step(S.s,S.p,m/n)},
    calc:()=>null,stats,note,draw,
    rec:(s,p,t)=>{const d=D_();return [t,S.s.t,d.Na,d.ECF,S.s.V,S.s.ADH/ADH0,d.renN,d.angN,d.aldoN,d.anpN]},recdt:0.2,hmax:900,
    plots:[{h:180,f:(p,R,hist)=>{const now=S.s.t,a=rng(hist,2,130,150,10),b=rng(hist,3,10,18,2);return {xmin:win(hist,now),xmax:0,ymin:a[0],ymax:a[1],xlabel:T_(TX.hrs),ylabel:"Na⁺, mmol/L",ycolor:COL.na,y2:{min:b[0],max:b[1],label:T_(TX.ecfL),color:COL.isf},series:[ser(hist,now,2,COL.na),Object.assign(ser(hist,now,3,COL.isf),{ax:2})]}}},
           {h:180,f:(p,R,hist)=>{const now=S.s.t;return {xmin:win(hist,now),xmax:0,ymin:0,ymax:top(hist,[4],2,2),xlabel:T_(TX.hrs),ylabel:T_(TX.urF),ycolor:COL.ur,series:[ser(hist,now,4,COL.ur)]}}},
           {h:190,wide:1,f:(p,R,hist)=>{const now=S.s.t;return {xmin:win(hist,now),xmax:0,ymin:0,ymax:top(hist,[5,6,7,8,9],4,1),xlabel:T_(TX.hrs),ylabel:T_(TX.xn),series:[ser(hist,now,5,COL.adh),ser(hist,now,6,COL.ren),ser(hist,now,7,COL.ang),ser(hist,now,8,COL.aldo,[5,4]),ser(hist,now,9,COL.anp,[5,4])],hlines:[{y:1,color:COL.grid||"rgba(120,124,132,.7)"}]}}}],
    legend:LEG.map(x=>`<span><i style="background:${x[0]}"></i>${T_(x[1])}</span>`).join("")});
  const card=main.querySelector(".card");
  if(!(window.SEC3D&&SEC3D[ID])||!card)return;
  const box=document.createElement("div");
  const h=innerWidth<=700?Math.min(460,Math.round(innerHeight*0.62)):460;
  box.innerHTML=typeof wrap3D==="function"?wrap3D("w3"+ID,h):`<div id="w3${ID}" style="height:${h}px"></div>`;
  const w3=box.firstElementChild;card.parentNode.insertBefore(w3,card);
  const get=()=>Object.assign({},S.s,D_(),{p:S.p});
  try{const stop=SEC3D[ID].mount(w3,get);if(typeof stop==="function")(window.__cleanups=window.__cleanups||[]).push(stop)}catch(e){console.error(e)}
}

// ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
const li=a=>"<ul>"+a.map(x=>`<li>${x}</li>`).join("")+"</ul>";
const book={
 title:L("Регулация на обема и осмолалитета (ADH, РААС)","Regulation of volume and osmolality (ADH, RAAS)"),
 lead:L("Концентрацията на Na⁺ в плазмата се пази чрез водата (ADH и жажда). Обемът на извънклетъчната течност се пази чрез количеството Na⁺ (РААС, ANP и налягането).","Plasma Na⁺ concentration is guarded through water (ADH and thirst). Extracellular fluid volume is guarded through the amount of Na⁺ (the RAAS, ANP and pressure)."),
 adv:L("Guyton & Hall, 14 изд., гл. 19, 25, 28–30; Boron & Boulpaep, гл. 40","Guyton & Hall, 14th ed., ch. 19, 25, 28–30; Boron & Boulpaep, ch. 40"),
 secs:[
  {h:L("Цел","Goal"),html:"<p>"+L("Да разбереш как тялото държи отделно осмолалитета и обема, кой хормон отговаря на всяко нарушение и защо SIADH, безвкусният диабет и синдромът на Conn изглеждат така.","To understand how the body controls osmolality and volume separately, which hormone answers each disturbance, and why SIADH, diabetes insipidus and Conn's syndrome look the way they do.")+"</p>"},
  {h:L("Норма","Normal values"),html:li([
   L("Обща вода ≈ 42 L (60 % от 70 kg): ≈ 28 L в клетките и ≈ 14 L извън тях (интерстиций ≈ 11 L, плазма ≈ 3 L).","Total body water ≈ 42 L (60 % of 70 kg): ≈ 28 L inside the cells and ≈ 14 L outside (interstitium ≈ 11 L, plasma ≈ 3 L)."),
   L("Осмолалитет ≈ 290 mOsm/kg навсякъде; Na⁺ 140 mmol/L, K⁺ 4,2 mmol/L в плазмата.","Osmolality ≈ 290 mOsm/kg everywhere; plasma Na⁺ 140 mmol/L and K⁺ 4.2 mmol/L."),
   L("Урина ≈ 1–1,5 L на ден; осмолалитетът ѝ може да е от 50 до 1200 mOsm/kg. Задължителният обем е ≈ 0,5 L на ден (600 mOsm / 1200 mOsm/kg).","Urine ≈ 1–1.5 L per day; its osmolality can range from 50 to 1200 mOsm/kg. The obligatory volume is ≈ 0.5 L per day (600 mOsm / 1200 mOsm/kg)."),
   L("ADH в плазмата ≈ 1–3 pg/mL; прагът за отделянето му е ≈ 280–285 mOsm/kg, а прагът на жаждата е ≈ 295 mOsm/kg.","Plasma ADH ≈ 1–3 pg/mL; its release threshold is ≈ 280–285 mOsm/kg and the thirst threshold is ≈ 295 mOsm/kg.")])},
  {h:L("Механизъм","Mechanism"),html:li([
   L("Мембраните пропускат вода, затова осмолалитетът в клетките и извън тях е еднакъв. Na⁺ остава извън клетките и неговото количество определя обема на извънклетъчната течност.","Membranes are permeable to water, so osmolality is the same inside and outside the cells. Na⁺ stays outside the cells, and its amount sets extracellular fluid volume."),
   L("Изотоничният разтвор (0,9 % NaCl) остава извън клетките. Чистата вода се разпределя навсякъде, 2/3 в клетките. Хипертоничният разтвор изтегля вода от клетките.","Isotonic solution (0.9 % NaCl) stays outside the cells. Pure water distributes everywhere, 2/3 of it into the cells. Hypertonic solution draws water out of the cells."),
   L("ADH се синтезира в супраоптичното и паравентрикуларното ядро и се отделя от задната хипофиза. Чрез V2 рецептора (Gs, cAMP, PKA) вгражда аквапорин-2 в апикалната мембрана на главните клетки и водата се реабсорбира.","ADH is synthesised in the supraoptic and paraventricular nuclei and released from the posterior pituitary. Through the V2 receptor (Gs, cAMP, PKA) it inserts aquaporin-2 into the apical membrane of the principal cells, and water is reabsorbed."),
   L("Ренинът от юкстагломерулните клетки откъсва ангиотензин I от ангиотензиногена. ACE, главно в белите дробове, го превръща в ангиотензин II.","Renin from the juxtaglomerular cells cleaves angiotensin I from angiotensinogen. ACE, mainly in the lungs, converts it to angiotensin II."),
   L("Ang II действа през AT1 рецептора: свива артериолите (най-силно еферентната), засилва реабсорбцията на Na⁺ в проксималния тубул и стимулира алдостерона, жаждата и ADH.","Ang II acts through the AT1 receptor: it constricts arterioles (the efferent one most), increases Na⁺ reabsorption in the proximal tubule and stimulates aldosterone, thirst and ADH."),
   L("Алдостеронът се свързва с минералкортикоидния рецептор в главната клетка и за часове увеличава ENaC и Na⁺/K⁺-ATP-азата: Na⁺ се реабсорбира, K⁺ се секретира през ROMK.","Aldosterone binds the mineralocorticoid receptor in the principal cell and over hours increases ENaC and the Na⁺/K⁺-ATPase: Na⁺ is reabsorbed and K⁺ is secreted through ROMK.")])},
  {h:L("Регулация","Regulation"),html:li([
   L("Осмолалитет: осморецепторите отчитат промяна от 1–2 %. По-висок осмолалитет → ADH и жажда → задържа се вода → осмолалитетът се връща.","Osmolality: the osmoreceptors detect a 1–2 % change. Higher osmolality → ADH and thirst → water is retained → osmolality returns."),
   L("Обем: спад на налягането, малко NaCl в macula densa и симпатикусът (β₁) отделят ренин → Ang II → алдостерон → задържа се Na⁺, а с него и вода.","Volume: a fall in pressure, low NaCl at the macula densa and sympathetic drive (β₁) release renin → Ang II → aldosterone → Na⁺ is retained, and water with it."),
   L("Загуба над ≈ 10 % от обема отделя ADH чрез барорецепторите дори при нормален осмолалитет.","A loss of more than ≈ 10 % of volume releases ADH through the baroreceptors even at normal osmolality."),
   L("Излишък на обем: предсърдията се разтягат и отделят ANP. Той увеличава GFR и натриурезата и потиска ренина, алдостерона и ADH.","Volume excess: the atria stretch and release ANP. It increases GFR and natriuresis and suppresses renin, aldosterone and ADH."),
   L("Налягателна натриуреза: по-високото артериално налягане увеличава отделянето на Na⁺ и вода. Това е основният дългосрочен механизъм за обема и налягането.","Pressure natriuresis: higher arterial pressure increases Na⁺ and water excretion. This is the main long-term mechanism for volume and pressure."),
   L("Високият K⁺ в плазмата стимулира пряко алдостерона, а той отделя K⁺ с урината.","High plasma K⁺ stimulates aldosterone directly, and aldosterone excretes K⁺ in the urine.")])},
  {h:L("Клиника","Clinical"),html:li([
   L("SIADH: ADH не се потиска. Хипонатриемия с концентрирана урина при нормален или леко увеличен обем, без отоци.","SIADH: ADH is not suppressed. Hyponatraemia with concentrated urine at normal or slightly increased volume, without oedema."),
   L("Безвкусен диабет: полиурия с разредена урина. При централната форма липсва ADH и десмопресинът помага. При нефрогенната бъбрекът не отговаря и десмопресинът не помага.","Diabetes insipidus: polyuria with dilute urine. In the central form ADH is absent and desmopressin helps. In the nephrogenic form the kidney does not respond and desmopressin does not help."),
   L("Синдром на Conn (първичен хипералдостеронизъм): хипертония, хипокалиемия и потиснат ренин. Няма отоци заради алдостероновото бягство.","Conn's syndrome (primary hyperaldosteronism): hypertension, hypokalaemia and suppressed renin. There is no oedema because of aldosterone escape."),
   L("Адисонова болест: без алдостерон Na⁺ се губи, обемът и налягането падат, K⁺ расте, ренинът е висок. Липсата на кортизол засилва отделянето на ADH и задълбочава хипонатриемията.","Addison's disease: without aldosterone Na⁺ is lost, volume and pressure fall, K⁺ rises and renin is high. The lack of cortisol increases ADH release and deepens the hyponatraemia."),
   L("ACE инхибиторите спират образуването на Ang II, а сартаните блокират AT1 рецептора. И двете понижават алдостерона и налягането и повишават ренина; K⁺ може да се покачи. При сартаните Ang II в кръвта е висок.","ACE inhibitors stop Ang II formation, and sartans block the AT1 receptor. Both lower aldosterone and pressure and raise renin; K⁺ may rise. With sartans circulating Ang II is high."),
   L("Кръвозагуба: губи се изотонична течност. Na⁺ е нормален, но РААС, ADH и жаждата са включени. Ако се пие само вода, настъпва хипонатриемия.","Haemorrhage: isotonic fluid is lost. Na⁺ is normal, but the RAAS, ADH and thirst are switched on. If only water is drunk, hyponatraemia follows.")])}
 ],
 key:[
  L("Обща вода ≈ 42 L: 2/3 в клетките, 1/3 извън тях; плазмата е ≈ 3 L.","Total water ≈ 42 L: 2/3 inside the cells, 1/3 outside; plasma is ≈ 3 L."),
  L("Концентрацията на Na⁺ зависи от водата: ADH и жажда. Обемът зависи от количеството Na⁺: РААС, ANP, налягане.","Na⁺ concentration depends on water: ADH and thirst. Volume depends on the amount of Na⁺: RAAS, ANP, pressure."),
  L("ADH: осмоларен стимул при 1–2 % промяна; обемен стимул при загуба над 10 %. Действа чрез V2 и аквапорин-2.","ADH: osmotic stimulus at a 1–2 % change; volume stimulus at a loss above 10 %. It acts through V2 and aquaporin-2."),
  L("Ренин ← ниско налягане, малко NaCl в macula densa, β₁. Ang II → вазоконстрикция, алдостерон, жажда, ADH.","Renin ← low pressure, low NaCl at the macula densa, β₁. Ang II → vasoconstriction, aldosterone, thirst, ADH."),
  L("Алдостерон: Na⁺ навътре, K⁺ навън. ANP и налягателната натриуреза отделят излишния Na⁺.","Aldosterone: Na⁺ in, K⁺ out. ANP and pressure natriuresis remove excess Na⁺.")]
};
const tests=[
 {q:L("Колко е общата телесна вода при мъж с 70 kg и как се разпределя?","What is total body water in a 70 kg man and how is it distributed?"),opts:[L("≈ 14 L, цялата извън клетките","≈ 14 L, all outside the cells"),L("≈ 42 L: ≈ 28 L в клетките и ≈ 14 L извън тях","≈ 42 L: ≈ 28 L inside the cells and ≈ 14 L outside"),L("≈ 42 L: по равно в клетките и извън тях","≈ 42 L: equally inside and outside the cells"),L("≈ 60 L: ≈ 40 L в клетките и ≈ 20 L извън тях","≈ 60 L: ≈ 40 L inside the cells and ≈ 20 L outside")],a:1,
  expl:L("60 % от 70 kg ≈ 42 L. Две трети (≈ 28 L) са вътреклетъчни, една трета (≈ 14 L) извънклетъчни: ≈ 11 L интерстиций и ≈ 3 L плазма.","60 % of 70 kg ≈ 42 L. Two thirds (≈ 28 L) are intracellular and one third (≈ 14 L) extracellular: ≈ 11 L interstitium and ≈ 3 L plasma.")},
 {q:L("Къде остава 1 L изотоничен NaCl (0,9 %), вливан венозно?","Where does 1 L of intravenous isotonic NaCl (0.9 %) stay?"),opts:[L("2/3 в клетките, 1/3 извън тях","2/3 inside the cells, 1/3 outside"),L("В извънклетъчната течност","In the extracellular fluid"),L("Само в плазмата","Only in the plasma"),L("Изцяло в клетките","Entirely inside the cells")],a:1,
  expl:L("Na⁺ не влиза в клетките, а осмолалитетът на разтвора е като на плазмата. Водата не се мести и целият литър разширява извънклетъчната течност: ≈ 1/4 в плазмата и ≈ 3/4 в интерстиция.","Na⁺ does not enter the cells, and the solution has the osmolality of plasma. Water does not shift and the whole litre expands the extracellular fluid: ≈ 1/4 in plasma and ≈ 3/4 in the interstitium.")},
 {q:L("Изпит 1 L чиста вода се разпределя:","1 L of pure water, once drunk, distributes:"),opts:[L("Изцяло в плазмата","Entirely in the plasma"),L("Изцяло в извънклетъчната течност","Entirely in the extracellular fluid"),L("≈ 2/3 в клетките и ≈ 1/3 извън тях","≈ 2/3 inside the cells and ≈ 1/3 outside"),L("Изцяло в клетките","Entirely inside the cells")],a:2,
  expl:L("Водата без соли понижава осмолалитета навсякъде еднакво и се разпределя пропорционално на обемите. Затова извънклетъчният обем почти не се променя, а Na⁺ пада.","Water without salt lowers osmolality equally everywhere and distributes in proportion to the volumes. Extracellular volume therefore hardly changes, while Na⁺ falls.")},
 {q:L("Къде се синтезира ADH (вазопресин)?","Where is ADH (vasopressin) synthesised?"),opts:[L("В задната хипофиза","In the posterior pituitary"),L("В супраоптичното и паравентрикуларното ядро на хипоталамуса","In the supraoptic and paraventricular nuclei of the hypothalamus"),L("В юкстагломерулните клетки","In the juxtaglomerular cells"),L("В кората на надбъбрека","In the adrenal cortex")],a:1,
  expl:L("ADH се синтезира в телата на невроните на двете ядра. Пренася се по аксоните и се отделя от задната хипофиза.","ADH is synthesised in the cell bodies of neurons in both nuclei. It travels along the axons and is released from the posterior pituitary.")},
 {q:L("Каква промяна в осмолалитета стига, за да се промени ADH, и каква загуба на обем?","What change in osmolality is enough to alter ADH, and what loss of volume?"),opts:[L("≈ 1–2 % осмолалитет; над ≈ 10 % обем","≈ 1–2 % osmolality; more than ≈ 10 % volume"),L("≈ 10 % осмолалитет; ≈ 1 % обем","≈ 10 % osmolality; ≈ 1 % volume"),L("≈ 20 % и за двете","≈ 20 % for both"),L("Осмолалитетът не влияе на ADH","Osmolality does not affect ADH")],a:0,
  expl:L("Осморецепторите са много чувствителни. Обемният стимул има висок праг, но при голяма загуба става по-силен от осмоларния.","The osmoreceptors are very sensitive. The volume stimulus has a high threshold, but with a large loss it becomes stronger than the osmotic one.")},
 {q:L("Как ADH увеличава реабсорбцията на вода в събирателния канал?","How does ADH increase water reabsorption in the collecting duct?"),opts:[L("Отваря ENaC канали","It opens ENaC channels"),L("V2 рецептор → Gs → cAMP → вграждане на аквапорин-2 в апикалната мембрана","V2 receptor → Gs → cAMP → insertion of aquaporin-2 into the apical membrane"),L("Засилва Na⁺/K⁺-ATP-азата в проксималния тубул","It boosts the Na⁺/K⁺-ATPase in the proximal tubule"),L("Затваря аквапорин-3 базолатерално","It closes basolateral aquaporin-3")],a:1,
  expl:L("V2 е рецептор, свързан с Gs. cAMP и PKA фосфорилират AQP2 и везикулите се сливат с апикалната мембрана. Водата излиза базолатерално през AQP3 и AQP4 към хиперосмотичния интерстиций.","V2 is a Gs-coupled receptor. cAMP and PKA phosphorylate AQP2 and the vesicles fuse with the apical membrane. Water leaves basolaterally through AQP3 and AQP4 into the hyperosmotic interstitium.")},
 {q:L("Максималният осмолалитет на урината е ≈ 1200 mOsm/kg, а дневно трябва да се отделят ≈ 600 mOsm. Колко е задължителният обем урина?","Maximal urine osmolality is ≈ 1200 mOsm/kg and ≈ 600 mOsm must be excreted daily. What is the obligatory urine volume?"),opts:[L("≈ 0,1 L на ден","≈ 0.1 L per day"),L("≈ 0,5 L на ден","≈ 0.5 L per day"),L("≈ 1,5 L на ден","≈ 1.5 L per day"),L("≈ 5 L на ден","≈ 5 L per day")],a:1,
  expl:L("600 mOsm / 1200 mOsm/kg ≈ 0,5 L на ден. С по-малко урина осмолите не могат да се отделят.","600 mOsm / 1200 mOsm/kg ≈ 0.5 L per day. With less urine the osmoles cannot be excreted.")},
 {q:L("Кое НЕ стимулира отделянето на ренин?","Which does NOT stimulate renin release?"),opts:[L("Ниско налягане в аферентната артериола","Low pressure in the afferent arteriole"),L("Малко NaCl в macula densa","Low NaCl at the macula densa"),L("Симпатикус (β₁ рецептори)","Sympathetic drive (β₁ receptors)"),L("Висок ANP","High ANP")],a:3,
  expl:L("ANP потиска ренина. Другите три са класическите стимули за юкстагломерулните клетки.","ANP suppresses renin. The other three are the classic stimuli for the juxtaglomerular cells.")},
 {q:L("Кои са двата най-силни стимула за отделяне на алдостерон?","What are the two strongest stimuli for aldosterone release?"),opts:[L("Ангиотензин II и високият K⁺ в плазмата","Angiotensin II and high plasma K⁺"),L("ADH и ANP","ADH and ANP"),L("Високият Na⁺ и ACTH","High Na⁺ and ACTH"),L("Глюкозата и инсулинът","Glucose and insulin")],a:0,
  expl:L("Зона гломерулоза отговаря главно на Ang II и на хиперкалиемията. ACTH има само допълнителна роля, а ANP потиска алдостерона.","The zona glomerulosa responds mainly to Ang II and to hyperkalaemia. ACTH has only a permissive role, and ANP suppresses aldosterone.")},
 {q:L("Как алдостеронът действа в главната клетка на събирателния канал?","How does aldosterone act in the principal cell of the collecting duct?"),opts:[L("Вгражда аквапорин-2","It inserts aquaporin-2"),L("Чрез минералкортикоидния рецептор увеличава ENaC и Na⁺/K⁺-ATP-азата: Na⁺ се реабсорбира, K⁺ се секретира","Through the mineralocorticoid receptor it increases ENaC and the Na⁺/K⁺-ATPase: Na⁺ is reabsorbed and K⁺ is secreted"),L("Блокира ROMK и задържа K⁺","It blocks ROMK and retains K⁺"),L("Действа само в проксималния тубул","It acts only in the proximal tubule")],a:1,
  expl:L("Стероидът влиза в клетката и действа чрез ядрен рецептор, за часове. Повече Na⁺ навлиза през ENaC, луменът става по-отрицателен и K⁺ излиза през ROMK.","The steroid enters the cell and acts through a nuclear receptor, over hours. More Na⁺ enters through ENaC, the lumen becomes more negative and K⁺ leaves through ROMK.")},
 {q:L("Какво е типично за SIADH?","What is typical of SIADH?"),opts:[L("Хипернатриемия и полиурия","Hypernatraemia and polyuria"),L("Хипонатриемия, концентрирана урина, нормален или леко увеличен обем без отоци","Hyponatraemia, concentrated urine, normal or slightly increased volume without oedema"),L("Отоци и хипертония","Oedema and hypertension"),L("Хиперкалиемия и потиснат ADH","Hyperkalaemia and suppressed ADH")],a:1,
  expl:L("ADH не се потиска и водата се задържа. Две трети отиват в клетките, а налягателната натриуреза и ANP отделят Na⁺. Затова хипонатриемията е еуволемична.","ADH is not suppressed and water is retained. Two thirds enter the cells, while pressure natriuresis and ANP excrete Na⁺. The hyponatraemia is therefore euvolaemic.")},
 {q:L("Пациент с полиурия ≈ 10 L на ден и урина 60 mOsm/kg не реагира на десмопресин. Най-вероятно е:","A patient with polyuria of ≈ 10 L per day and urine of 60 mOsm/kg does not respond to desmopressin. Most likely:"),opts:[L("Централен безвкусен диабет","Central diabetes insipidus"),L("Нефрогенен безвкусен диабет","Nephrogenic diabetes insipidus"),L("SIADH","SIADH"),L("Първичен хипералдостеронизъм","Primary hyperaldosteronism")],a:1,
  expl:L("При нефрогенната форма ADH е висок, но V2 рецепторът или AQP2 не отговарят, затова десмопресинът не помага. При централната форма десмопресинът концентрира урината.","In the nephrogenic form ADH is high, but the V2 receptor or AQP2 does not respond, so desmopressin does not help. In the central form desmopressin concentrates the urine.")},
 {q:L("Защо при първичен хипералдостеронизъм обикновено няма отоци?","Why is there usually no oedema in primary hyperaldosteronism?"),opts:[L("Алдостеронът не задържа Na⁺","Aldosterone does not retain Na⁺"),L("Налягателната натриуреза и ANP ограничават задържането на Na⁺ (алдостероново бягство)","Pressure natriuresis and ANP limit Na⁺ retention (aldosterone escape)"),L("Пациентите не пият вода","The patients do not drink water"),L("GFR пада до нула","GFR falls to zero")],a:1,
  expl:L("Задържат се само ≈ 1–2 L. Налягането и ANP растат и натриурезата се връща към приема. Остават хипертонията, хипокалиемията и потиснатият ренин.","Only ≈ 1–2 L is retained. Pressure and ANP rise and natriuresis returns to intake. Hypertension, hypokalaemia and suppressed renin remain.")},
 {q:L("При Адисонова болест (надбъбречна недостатъчност) се очаква:","In Addison's disease (adrenal insufficiency) one expects:"),opts:[L("Na⁺ ↑, K⁺ ↓, ренин ↓","Na⁺ ↑, K⁺ ↓, renin ↓"),L("Na⁺ ↓, K⁺ ↑, по-малък обем, ренин ↑","Na⁺ ↓, K⁺ ↑, lower volume, renin ↑"),L("Na⁺ и K⁺ без промяна","Na⁺ and K⁺ unchanged"),L("Увеличен обем с отоци","Increased volume with oedema")],a:1,
  expl:L("Без алдостерон Na⁺ се губи с урината, а K⁺ се задържа. Обемът и налягането падат и ренинът расте. Ниският обем и липсата на кортизол отделят ADH, затова Na⁺ пада.","Without aldosterone Na⁺ is lost in the urine and K⁺ is retained. Volume and pressure fall and renin rises. Low volume and the lack of cortisol release ADH, so Na⁺ falls.")}
];
[2,0,3,1,2,3,1,3,0,2,0,3,1,2].forEach((to,i)=>mv(tests[i],to));
const gl=[
 {t:L("Осмолалитет","Osmolality"),re:"осмолалитет[а-я]*",d:L("Брой осмотично активни частици в 1 kg вода (mOsm/kg). В плазмата е ≈ 290, приблизително 2 × [Na⁺] + глюкоза + урея.","Number of osmotically active particles in 1 kg of water (mOsm/kg). In plasma it is ≈ 290, roughly 2 × [Na⁺] + glucose + urea.")},
 {t:L("Антидиуретичен хормон (вазопресин)","Antidiuretic hormone (vasopressin)"),re:"ADH|антидиуретичн[а-я]* хормон[а-я]*|вазопресин[а-я]*",d:L("Пептид от супраоптичното и паравентрикуларното ядро на хипоталамуса, отделя се от задната хипофиза. Чрез V2 рецептора вгражда AQP2 в събирателния канал и задържа вода.","Peptide from the supraoptic and paraventricular nuclei of the hypothalamus, released from the posterior pituitary. Through the V2 receptor it inserts AQP2 in the collecting duct and retains water.")},
 {t:L("Аквапорин-2","Aquaporin-2"),re:"аквапорин[а-я]*-2|AQP2",d:L("Воден канал (тетрамер) на главните клетки. Под действие на ADH се вгражда от везикули в апикалната мембрана.","Water channel (tetramer) of the principal cells. Under ADH it is inserted from vesicles into the apical membrane.")},
 {t:L("Ренин","Renin"),re:"ренин[а-я]*",d:L("Протеаза от юкстагломерулните клетки. Отделя се при ниско налягане, малко NaCl в macula densa и β₁ стимулация. Откъсва ангиотензин I от ангиотензиногена.","Protease from the juxtaglomerular cells. Released by low pressure, low NaCl at the macula densa and β₁ stimulation. It cleaves angiotensin I from angiotensinogen.")},
 {t:L("Ангиотензин II","Angiotensin II"),re:"ангиотензин[а-я]* II|Ang II",d:L("Октапептид, образуван от ACE. През AT1 рецептора свива артериолите, засилва реабсорбцията на Na⁺ и стимулира алдостерона, жаждата и ADH.","Octapeptide formed by ACE. Through the AT1 receptor it constricts arterioles, increases Na⁺ reabsorption and stimulates aldosterone, thirst and ADH.")},
 {t:L("Алдостерон","Aldosterone"),re:"алдостерон[а-я]*",d:L("Минералкортикоид от зона гломерулоза. Чрез ENaC и Na⁺/K⁺-ATP-азата засилва реабсорбцията на Na⁺ и секрецията на K⁺ в събирателния канал.","Mineralocorticoid from the zona glomerulosa. Through ENaC and the Na⁺/K⁺-ATPase it increases Na⁺ reabsorption and K⁺ secretion in the collecting duct.")},
 {t:L("Предсърден натриуретичен пептид","Atrial natriuretic peptide"),re:"ANP|предсърд[а-я]* натриуретич[а-я]* пептид[а-я]*",d:L("Хормон от разтегнатите предсърдия. Увеличава натриурезата и GFR и потиска ренина, алдостерона и ADH.","Hormone from the stretched atria. It increases natriuresis and GFR and suppresses renin, aldosterone and ADH.")},
 {t:L("Налягателна натриуреза","Pressure natriuresis"),re:"налягателн[а-я]* натриурез[а-я]*|налягателн[а-я]* диурез[а-я]*",d:L("Повишеното артериално налягане увеличава отделянето на Na⁺ и вода. Това е основният дългосрочен механизъм за обема и налягането.","Raised arterial pressure increases Na⁺ and water excretion. This is the main long-term mechanism for volume and pressure.")},
 {t:L("SIADH","SIADH"),re:"SIADH",d:L("Синдром на неадекватно отделяне на ADH: еуволемична хипонатриемия с концентрирана урина.","Syndrome of inappropriate ADH secretion: euvolaemic hyponatraemia with concentrated urine.")},
 {t:L("Безвкусен диабет","Diabetes insipidus"),re:"безвкусн[а-я]* диабет[а-я]*",d:L("Полиурия с разредена урина. Централен: липсва ADH. Нефрогенен: бъбрекът не отговаря на ADH.","Polyuria with dilute urine. Central: ADH is absent. Nephrogenic: the kidney does not respond to ADH.")},
 {t:L("Сартан (блокер на AT1 рецептора)","Sartan (AT1 receptor blocker)"),re:"сартан[а-я]*",d:L("Лекарство, което блокира AT1 рецептора на ангиотензин II. Понижава алдостерона и налягането; ренинът и Ang II в кръвта се покачват.","Drug that blocks the AT1 receptor for angiotensin II. It lowers aldosterone and pressure; renin and circulating Ang II rise.")},
 {t:L("Алдостероново бягство","Aldosterone escape"),re:"алдостеронов[а-я]* бягств[а-я]*",d:L("При траен излишък на алдостерон задържането на Na⁺ спира след ≈ 1–2 L, защото налягането и ANP увеличават натриурезата.","With sustained aldosterone excess, Na⁺ retention stops after ≈ 1–2 L because pressure and ANP increase natriuresis.")}
];
// заглавието на раздела: i18n.js помни липсващия превод отпреди зареждането на този файл, затова тук се поправя пряко
const TT=L("Регулация на обема и осмолалитета (ADH, РААС) — PhysioNova","Regulation of volume and osmolality (ADH, RAAS) — PhysioNova");
const fixTitle=()=>{if(document.title===TT&&T_(book.title)!==book.title)document.title=EN[TT]};
try{const te=document.querySelector("title");if(te&&window.MutationObserver)new MutationObserver(fixTitle).observe(te,{childList:true,characterData:true,subtree:true})}catch(e){}
zRegister(ID,{name:L("Обем и осмолалитет","Volume and osmolality"),view,book,tests,exp:EXP,gl,en:EN});
fixTitle();
})();
