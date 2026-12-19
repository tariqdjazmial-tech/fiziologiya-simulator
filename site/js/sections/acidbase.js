/* ===== acidbase: Киселинно-алкален баланс (Хендерсон–Хаселбалх, диаграма на Давенпорт) — модел, изглед, урок, тест, речник =====
   Спецификация: design/topics/acidbase/spec.json. Guyton & Hall 14 изд., гл. 31, 40–42; Boron & Boulpaep гл. 28, 39;
   Albert, Dell & Winters 1967 (формула на Winter); Berend 2014 (очаквана компенсация); Davenport 1974.
   Основа: abSolve и abCalc от js/sys2.js (1352–1355) са копирани дословно (само Z.cl → cl); диаграмата и гамблеграмата са от viewAcidBase (1378–1400),
   със сменени цветове (без зелено и жълто). Моделът е алгебричен: всяка промяна дава новото равновесие веднага, t е само за анимацията.
   Плъзгачът comp е степен на компенсация (0 = остро, 100 = напълно развита), не време. Na⁺ е постоянен (140 mmol/L). */
(function(){
"use strict";
const ID="acidbase";
// ---------- МОДЕЛ (чист JS, без DOM; node design/tools/spec-test.mjs acidbase) ----------
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));   // = Z.cl от sys2.js (тук Z е общият 2D комплект, затова името е друго)
// пресечна точка на буферната линия [HCO₃⁻] = 24 + M − β·(pH − 7,4) и изобарата [HCO₃⁻] = 0,03·P_CO₂·10^(pH − 6,1)
function abSolve(pco,M,beta){let a=6.5,b=8.1;for(let i=0;i<50;i++){const m=(a+b)/2;(0.03*pco*Math.pow(10,m-6.1)<24+M-beta*(m-7.4))?a=m:b=m}const pH=(a+b)/2;return {pH,hco3:0.03*pco*Math.pow(10,pH-6.1)}}
// p: pco mmHg, comp %, hb g/dL, U/L/V mmol/L → pH, hco3 mmol/L, pco mmHg, M (= BE) mmol/L, beta mmol/L/pH, ag mmol/L, cl mmol/L, H nmol/L
function abCalc(p){const beta=8+1.15*p.hb,k=p.comp/100,M0=p.V-p.U-p.L;let pco=p.pco,M=M0+k*(p.pco-40)*(p.pco>40?0.3:0.35),r=abSolve(pco,M,beta);
  if(Math.abs(M0)>0.5)for(let i=0;i<30;i++){const ex=M0<0?1.5*r.hco3+8:40+0.7*(r.hco3-24);pco=p.pco+k*(cl(ex,10,60)-40)*0.9;r=abSolve(pco,M,beta)}
  const ag=12+p.U;return {pH:r.pH,hco3:r.hco3,pco,M,M0,beta,ag,cl:140-r.hco3-ag,H:Math.pow(10,9-r.pH)}}
const M={
  params0:()=>({pco:40,comp:0,hb:15,U:0,L:0,V:0}),          // mmHg, %, g/dL, mmol/L, mmol/L, mmol/L
  init:p=>({t:0}),                                           // s (само за анимацията)
  step:(s,p,dt)=>{s.t+=dt;return s},
  derived:(s,p)=>{const R=abCalc(p);return Object.assign({},R,{
    PaCO2:R.pco, BE:R.M, CO2d:0.03*R.pco, ratio:R.hco3/(0.03*R.pco),
    dHCO3ren:R.M-R.M0, dPCOresp:R.pco-p.pco, VArel:40/R.pco,
    winter:1.5*R.hco3+8, Hrel:R.H/40, Na:140})}
};
(window.__M=window.__M||{})[ID]=M;
if(typeof document==="undefined"||typeof zRegister!=="function"||typeof mkSim!=="function")return;   // Node: само моделът

// ====================== БРАУЗЪР ======================
const T_=x=>(window.T?window.T(x):x),EN=(window.__EN=window.__EN||{}),L=(bg,en)=>{if(en)EN[bg]=en;return bg};
const f=(v,d)=>(Number.isFinite(v)?(typeof fmt==="function"?fmt(v,d):v.toFixed(d)):"—").replace("-","−");
const COL={na:"#f76707",cl:"#4dabf7",hco3:"#1c7ed6",ag:"#a61e4d",oth:"#868e96",pt:"#e03131",buf:"#9c36b5",i20:"#4dabf7",i60:"#e8590c",i80:"#c2255c",nrm:"#748ffc"};

// ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
const S=(window.__S=window.__S||{})[ID]={p:M.params0(),s:null,d:null};
S.s=M.init(S.p);S.d=M.derived(S.s,S.p);

const PRE={
 norm:{n:L("Норма","Normal"),set:{},info:L("Нормална артериална кръв: pH 7,40, P<sub>CO₂</sub> 40 mmHg, HCO₃⁻ 24 mmol/L. Съотношението HCO₃⁻ : разтворен CO₂ е 20 : 1, а свободният H⁺ е само 40 nmol/L.","Normal arterial blood: pH 7.40, P<sub>CO₂</sub> 40 mmHg, HCO₃⁻ 24 mmol/L. The ratio HCO₃⁻ : dissolved CO₂ is 20 : 1 and free H⁺ is only 40 nmol/L.")},
 racA:{n:L("Остра респираторна ацидоза","Acute respiratory acidosis"),set:{pco:70},info:L("Хиповентилация (опиати, обструкция на дихателните пътища). CO₂ се задържа и точката се движи по буферната линия нагоре и наляво. HCO₃⁻ расте само с ≈ 1 mmol/L на 10 mmHg.","Hypoventilation (opioids, airway obstruction). CO₂ is retained and the point moves up and to the left along the buffer line. HCO₃⁻ rises by only ≈ 1 mmol/L per 10 mmHg.")},
 racC:{n:L("Хронична респираторна ацидоза (ХОББ)","Chronic respiratory acidosis (COPD)"),set:{pco:70,comp:100},info:L("За 3–5 дни бъбреците са повишили HCO₃⁻ с ≈ 3,5–4 mmol/L на всеки 10 mmHg CO₂: секретират повече H⁺ и отделят повече NH₄⁺. pH се приближава към 7,35, но остава под него.","Over 3–5 days the kidneys have raised HCO₃⁻ by ≈ 3.5–4 mmol/L for every 10 mmHg of CO₂: they secrete more H⁺ and excrete more NH₄⁺. pH approaches 7.35 but stays below it.")},
 ralk:{n:L("Респираторна алкалоза (хипервентилация)","Respiratory alkalosis (hyperventilation)"),set:{pco:25},info:L("Тревожност, болка, голяма височина. CO₂ се издишва и pH се покачва. Йонизираният Ca²⁺ пада и се появяват изтръпване и тетания.","Anxiety, pain, high altitude. CO₂ is blown off and pH rises. Ionised Ca²⁺ falls, causing tingling and tetany.")},
 dka:{n:L("Диабетна кетоацидоза","Diabetic ketoacidosis"),set:{U:18,comp:100},info:L("Кетокиселините изразходват HCO₃⁻, а анионите им остават в плазмата: анионната разлика е повишена. Дишането е дълбоко (Кусмаул) и P<sub>CO₂</sub> пада по формулата на Winter.","Ketoacids consume HCO₃⁻ and their anions stay in the plasma: the anion gap is raised. Breathing is deep (Kussmaul) and P<sub>CO₂</sub> falls as Winter's formula predicts.")},
 lac:{n:L("Лактатна ацидоза (шок), без компенсация","Lactic acidosis (shock), uncompensated"),set:{U:14},info:L("Тъканна хипоксия → млечна киселина. Показано е състоянието, преди дишането да отговори: P<sub>CO₂</sub> е още 40 mmHg. Премести компенсацията към 100 %.","Tissue hypoxia → lactic acid. This is the state before breathing responds: P<sub>CO₂</sub> is still 40 mmHg. Move compensation towards 100 %.")},
 diar:{n:L("Диария","Diarrhoea"),set:{L:12,comp:100},info:L("Чревният сок е богат на HCO₃⁻. Губи се основа, а мястото ѝ заема Cl⁻: хиперхлоремична ацидоза с нормална анионна разлика.","Intestinal fluid is rich in HCO₃⁻. Base is lost and Cl⁻ takes its place: hyperchloraemic acidosis with a normal anion gap.")},
 vom:{n:L("Повръщане","Vomiting"),set:{V:12,comp:100},info:L("Губи се стомашна HCl и HCO₃⁻ в кръвта расте, а Cl⁻ пада. Дишането се потиска слабо. Обемният дефицит и хипокалиемията поддържат алкалозата.","Gastric HCl is lost, blood HCO₃⁻ rises and Cl⁻ falls. Breathing is only slightly depressed. Volume depletion and hypokalaemia maintain the alkalosis.")},
 sal:{n:L("Салицилати (смесено нарушение)","Salicylates (mixed disorder)"),set:{pco:22,U:10},info:L("Салицилатите стимулират дихателния център и едновременно предизвикват метаболитна ацидоза. pH е почти нормално при силно абнормни P<sub>CO₂</sub> и HCO₃⁻.","Salicylates stimulate the respiratory centre and at the same time cause a metabolic acidosis. pH is almost normal while P<sub>CO₂</sub> and HCO₃⁻ are markedly abnormal.")}
};
// видими бутони: четирите основни нарушения (останалите състояния са в списъка и в експериментите)
const BT=[["norm",PRE.norm.n],["dka",L("Метаболитна ацидоза","Metabolic acidosis")],["vom",L("Метаболитна алкалоза","Metabolic alkalosis")],["racA",L("Дихателна ацидоза","Respiratory acidosis")],["ralk",L("Дихателна алкалоза","Respiratory alkalosis")]];
const SL=[
 {k:"pco",label:L("P<sub>CO₂</sub>, зададен от дишането","P<sub>CO₂</sub> set by breathing"),min:15,max:90,step:1,value:40,unit:"mmHg",hint:L("хиповентилация ↑, хипервентилация ↓","hypoventilation ↑, hyperventilation ↓")},
 {k:"comp",label:L("Компенсация","Compensation"),min:0,max:100,step:5,value:0,unit:"%",hint:L("0 — остро; 100 — напълно развита","0 — acute; 100 — fully developed")},
 {k:"U",label:L("Неизмерени аниони (лактат, кетотела)","Unmeasured anions (lactate, ketone bodies)"),min:0,max:25,step:1,value:0,unit:"mmol/L",hint:L("добавена киселина: анионната разлика расте","added acid: the anion gap rises")},
 {k:"L",label:L("Загуба на HCO₃⁻ (диария, тубулна ацидоза)","HCO₃⁻ loss (diarrhoea, tubular acidosis)"),min:0,max:20,step:1,value:0,unit:"mmol/L",hint:L("мястото на HCO₃⁻ заема Cl⁻","Cl⁻ replaces HCO₃⁻")},
 {k:"V",label:L("Загуба на H⁺ или прием на основи (повръщане)","H⁺ loss or base intake (vomiting)"),min:0,max:20,step:1,value:0,unit:"mmol/L",hint:L("HCO₃⁻ расте, Cl⁻ пада","HCO₃⁻ rises, Cl⁻ falls")},
 {k:"hb",label:L("Хемоглобин (небикарбонатен буфер)","Haemoglobin (non-bicarbonate buffer)"),min:5,max:20,step:0.5,value:15,d:1,unit:"g/dL",hint:L("определя наклона на буферната линия","sets the slope of the buffer line")}
];
const TX={
 ra:L("респираторна ацидоза","respiratory acidosis"),rk:L("респираторна алкалоза","respiratory alkalosis"),
 maH:L("метаболитна ацидоза с повишена анионна разлика","high anion gap metabolic acidosis"),
 maN:L("метаболитна ацидоза с нормална анионна разлика (хиперхлоремична)","normal anion gap (hyperchloraemic) metabolic acidosis"),
 mk:L("метаболитна алкалоза","metabolic alkalosis"),
 ok:L("<b>Нормален киселинно-алкален статус</b>: pH 7,35–7,45, P<sub>CO₂</sub> 35–45 mmHg, HCO₃⁻ 22–26 mmol/L.","<b>Normal acid–base status</b>: pH 7.35–7.45, P<sub>CO₂</sub> 35–45 mmHg, HCO₃⁻ 22–26 mmol/L."),
 mixed:L("Смесено нарушение:","Mixed disorder:"),
 acute:L("Без компенсация (остро състояние): работят само буферите.","Uncompensated (acute state): only the buffers are at work."),
 part:L("Частична компенсация.","Partial compensation."),
 kid:L("Бъбреците са компенсирали: променили са HCO₃⁻ в същата посока като P<sub>CO₂</sub>.","The kidneys have compensated: they changed HCO₃⁻ in the same direction as P<sub>CO₂</sub>."),
 resp:L("Дишането е компенсирало: P<sub>CO₂</sub> се е променил в същата посока като HCO₃⁻.","Breathing has compensated: P<sub>CO₂</sub> changed in the same direction as HCO₃⁻."),
 lo:L("pH е под 7,35 — ацидемия.","pH is below 7.35 — acidaemia."),hi:L("pH е над 7,45 — алкалемия.","pH is above 7.45 — alkalaemia."),mid:L("pH е в нормата.","pH is within the normal range."),
 rule:L("Правило: при компенсация pH се приближава към 7,4, но не го достига и не го преминава.","Rule: with compensation pH approaches 7.4 but neither reaches nor crosses it."),
 acid:L("ацидемия","acidaemia"),alk:L("алкалемия","alkalaemia"),cat:L("Катиони","Cations"),an:L("Аниони","Anions"),oth:L("др.","other"),
 agEq:L("анионна разлика = Na⁺ − Cl⁻ − HCO₃⁻","anion gap = Na⁺ − Cl⁻ − HCO₃⁻"),yl:L("HCO₃⁻, mmol/L","HCO₃⁻, mmol/L"),
 more:L("Буферна сила (хемоглобин)","Buffer strength (haemoglobin)"),preAria:L("Основни нарушения","Main disorders")
};
const LEG=[[COL.pt,L("изобара на сегашния P<sub>CO₂</sub> и точка на кръвта","isobar of the current P<sub>CO₂</sub> and the blood point")],[COL.buf,L("буферна линия (наклон β)","buffer line (slope β)")],
 [COL.nrm,L("нормална област: pH 7,35–7,45; HCO₃⁻ 22–26","normal range: pH 7.35–7.45; HCO₃⁻ 22–26")],[COL.na,"Na⁺"],[COL.cl,"Cl⁻"],[COL.hco3,"HCO₃⁻"],[COL.ag,L("неизмерени аниони A⁻","unmeasured anions A⁻")]];

// ---------- диагноза (бележката под диаграмата) ----------
function note(p,R){
  const a=[];if(p.pco>45)a.push(TX.ra);if(p.pco<35)a.push(TX.rk);if(R.M0<-2)a.push(p.U>4?TX.maH:TX.maN);if(R.M0>2)a.push(TX.mk);
  if(!a.length)return T_(TX.ok);
  const one=a.length===1,isR=one&&(a[0]===TX.ra||a[0]===TX.rk);
  const cmp=p.comp<10?TX.acute:p.comp>80?(one?(isR?TX.kid:TX.resp):""):TX.part;
  let nm=a.map(x=>T_(x)).join(" + ");if(one)nm=nm.charAt(0).toUpperCase()+nm.slice(1);
  return `<b>${one?"":T_(TX.mixed)+" "}${nm}</b>. ${cmp?T_(cmp)+" ":""}${T_(R.pH<7.35?TX.lo:R.pH>7.45?TX.hi:TX.mid)} ${T_(TX.rule)}`;
}
// очаквана компенсация по правилата (Berend 2014; Winter 1967) — за сравнение с измереното
function expected(p,R){
  const kP=L("Очакван P<sub>CO₂</sub>","Expected P<sub>CO₂</sub>"),kH=L("HCO₃⁻: остро · хронично","HCO₃⁻: acute · chronic");
  if(R.M0<-2)return [T_(kP),f(1.5*R.hco3+8,0)+" ± 2 mmHg"];
  if(R.M0>2)return [T_(kP),f(40+0.7*(R.hco3-24),0)+" ± 2 mmHg"];
  const d=(p.pco-40)/10;
  if(p.pco>45)return [T_(kH),f(24+d,0)+" · "+f(24+3.5*d,0)+" mmol/L"];
  if(p.pco<35)return [T_(kH),f(24+2*d,0)+" · "+f(24+4.5*d,0)+" mmol/L"];
  return [T_(L("Очаквана компенсация","Expected compensation")),"—"];
}
function stats(p,R){
  return [["pH",f(R.pH,2)],["P<sub>a</sub>CO₂",f(R.pco,0)+" mmHg"],["HCO₃⁻",f(R.hco3,1)+" mmol/L"],
    [T_(L("Излишък на основи (BE)","Base excess (BE)")),(R.M>0.5?"+":"")+f(R.M,0)+" mmol/L"],
    [T_(L("Анионна разлика","Anion gap")),f(R.ag,0)+" mmol/L"],
    expected(p,R),
    ["[H⁺]",f(R.H,0)+" nmol/L"],["Cl⁻",f(R.cl,0)+" mmol/L"]];
}
// ---------- диаграма на Давенпорт + гамблеграма (2D платно 640 × 350) ----------
function draw(g,p,R,t,dt){
  if(dt>0)M.step(S.s,S.p,Math.min(dt,0.1));
  if(!R)return;
  const mu=css("--muted"),ink=css("--ink"),X=h=>50+(h-7)/0.8*330,Y=v=>310-v/50*285;
  const iso=P=>{g.beginPath();for(let i=0;i<=80;i++){const h=7+i*0.01,v=0.03*P*Math.pow(10,h-6.1);if(v>52)break;i?g.lineTo(X(h),Y(v)):g.moveTo(X(h),Y(v))}g.stroke()};
  g.strokeStyle=css("--grid")||css("--line");g.lineWidth=1;
  for(let i=0;i<=8;i++){const h=7+i*0.1;g.beginPath();g.moveTo(X(h),Y(0));g.lineTo(X(h),Y(50));g.stroke();Z.T(g,X(h),Y(0)+14,f(h,1),{fs:11,c:mu})}
  for(let v=0;v<=50;v+=10){g.beginPath();g.moveTo(X(7),Y(v));g.lineTo(X(7.8),Y(v));g.stroke();Z.T(g,X(7)-6,Y(v)+4,v,{fs:11,c:mu,a:"right"})}
  Z.T(g,X(7.4),Y(0)+30,"pH",{fs:11.5,c:mu});g.save();g.translate(14,Y(25));g.rotate(-Math.PI/2);Z.T(g,0,0,T_(TX.yl),{fs:11.5,c:mu});g.restore();
  g.save();g.beginPath();g.rect(X(7),Y(50),330,285);g.clip();
  Z.box(g,X(7.35),Y(26),X(7.45)-X(7.35),Y(22)-Y(26),COL.nrm,COL.nrm,3,1,0.24);
  [[20,COL.i20,7.64],[40,mu,7.6],[60,COL.i60,7.42],[80,COL.i80,7.3]].forEach(([P,c,h])=>{g.strokeStyle=c;g.lineWidth=1.4;g.setLineDash(P===40?[]:[5,4]);iso(P);g.setLineDash([]);
    Z.T(g,X(h)+(P===80?-5:4),Y(0.03*P*Math.pow(10,h-6.1))-5,P+" mmHg",{fs:11,c,a:P===80?"right":"left"})});
  const bl=(m,c,d,w)=>{g.strokeStyle=c;g.lineWidth=w;g.setLineDash(d);g.beginPath();g.moveTo(X(7),Y(24+m+R.beta*0.4));g.lineTo(X(7.8),Y(24+m-R.beta*0.4));g.stroke();g.setLineDash([])};
  bl(0,mu,[4,4],1.2);bl(R.M,COL.buf,[],1.8);
  g.strokeStyle=COL.pt;g.lineWidth=2.4;iso(R.pco);
  if(Math.hypot(X(R.pH)-X(7.4),Y(R.hco3)-Y(24))>10&&typeof rArrow==="function")rArrow(g,X(7.4),Y(24),X(R.pH),Y(R.hco3),ink,1.6);
  g.fillStyle=COL.pt;g.beginPath();g.arc(X(R.pH),Y(R.hco3),6,0,7);g.fill();g.strokeStyle="#ffffff";g.lineWidth=1.5;g.stroke();g.restore();
  Z.T(g,X(7.02),Y(50)+13,T_(TX.acid),{fs:11,c:COL.i60,a:"left"});Z.T(g,X(7.78),Y(50)+13,T_(TX.alk),{fs:11,c:COL.hco3,a:"right"});
  // гамблеграма: катиони = аниони (Na⁺ 140 + други 10 = Cl⁻ + HCO₃⁻ + A⁻)
  const gx=436,gy=32,gh=246,sc=gh/150;
  const colm=(x,parts,ttl)=>{let y=gy+gh;Z.T(g,x+38,gy-9,T_(ttl),{fs:12,w:700,c:ink});parts.forEach(([v,c,l,tc])=>{const h=Math.max(0,v)*sc;y-=h;Z.box(g,x,y,76,h,c,css("--panel"),3,1,0.92);if(h>14)Z.T(g,x+38,y+h/2+4,l+" "+f(v,0),{fs:11,c:tc||"#ffffff",w:700})})};
  colm(gx,[[140,COL.na,"Na⁺"],[10,COL.oth,T_(TX.oth)]],TX.cat);
  colm(gx+100,[[R.cl,COL.cl,"Cl⁻","#1d1d1f"],[R.hco3,COL.hco3,"HCO₃⁻"],[R.ag+10,COL.ag,"A⁻"]],TX.an);
  Z.T(g,gx+88,gy+gh+20,T_(TX.agEq),{fs:11,c:mu});Z.T(g,gx+88,gy+gh+38,"= "+f(R.ag,0)+" mmol/L",{fs:12,w:700,c:ink});
}
const EXP=[
 {q:L("P<sub>CO₂</sub> се покачва остро до 70 mmHg. Колко се покачва HCO₃⁻ в първите минути?","P<sub>CO₂</sub> rises acutely to 70 mmHg. How much does HCO₃⁻ rise in the first minutes?"),opts:[L("Спада","It falls"),L("Малко — около 1 mmol/L на 10 mmHg","A little — about 1 mmol/L per 10 mmHg"),L("До около 40 mmol/L","To about 40 mmol/L")],a:1,set:{pre:"racA"},
  expl:L("Работят само небикарбонатните буфери (главно хемоглобинът) — точката се движи по буферната линия до HCO₃⁻ ≈ 28 mmol/L и pH ≈ 7,23. Бъбреците задържат HCO₃⁻ едва за 3–5 дни.","Only the non-bicarbonate buffers (mainly haemoglobin) are at work — the point moves along the buffer line to HCO₃⁻ ≈ 28 mmol/L and pH ≈ 7.23. The kidneys retain HCO₃⁻ only over 3–5 days.")},
 {q:L("Включи пълна компенсация при същия P<sub>CO₂</sub> 70 mmHg (ХОББ). Какво става с pH?","Switch on full compensation at the same P<sub>CO₂</sub> of 70 mmHg (COPD). What happens to pH?"),opts:[L("Става точно 7,40","It becomes exactly 7.40"),L("Приближава 7,35, но остава под него","It approaches 7.35 but stays below it"),L("Става алкално","It becomes alkaline")],a:1,set:{pre:"racC"},
  expl:L("Бъбреците повишават HCO₃⁻ до ≈ 35 mmol/L (≈ 3,5 на 10 mmHg) и pH става ≈ 7,32. Компенсацията не стига и никога не прескача 7,40.","The kidneys raise HCO₃⁻ to ≈ 35 mmol/L (≈ 3.5 per 10 mmHg) and pH becomes ≈ 7.32. Compensation neither reaches nor ever crosses 7.40.")},
 {q:L("Диабетна кетоацидоза. Какво прави дишането и колко е P<sub>CO₂</sub>?","Diabetic ketoacidosis. What does breathing do and what is P<sub>CO₂</sub>?"),opts:[L("Забавя се, P<sub>CO₂</sub> ↑","It slows, P<sub>CO₂</sub> ↑"),L("Задълбочава се, P<sub>CO₂</sub> ≈ 1,5 × HCO₃⁻ + 8","It deepens, P<sub>CO₂</sub> ≈ 1.5 × HCO₃⁻ + 8"),L("Не се променя","It does not change")],a:1,set:{pre:"dka"},
  expl:L("H⁺ стимулира хеморецепторите — дишане на Кусмаул. При HCO₃⁻ ≈ 10 mmol/L P<sub>CO₂</sub> пада до ≈ 25 mmHg (Winter: 23 ± 2). Анионната разлика е 30 mmol/L.","H⁺ stimulates the chemoreceptors — Kussmaul breathing. At HCO₃⁻ ≈ 10 mmol/L, P<sub>CO₂</sub> falls to ≈ 25 mmHg (Winter: 23 ± 2). The anion gap is 30 mmol/L.")},
 {q:L("Диария със загуба на 12 mmol/L HCO₃⁻. Каква е анионната разлика?","Diarrhoea with a loss of 12 mmol/L of HCO₃⁻. What is the anion gap?"),opts:[L("Повишена","Raised"),L("Нормална — Cl⁻ се покачва","Normal — Cl⁻ rises"),L("Понижена","Reduced")],a:1,set:{pre:"diar"},
  expl:L("Загубеният HCO₃⁻ се замества с Cl⁻ (≈ 113 mmol/L) — хиперхлоремична ацидоза. Анионната разлика остава 12. Сравни с кетоацидозата.","The lost HCO₃⁻ is replaced by Cl⁻ (≈ 113 mmol/L) — hyperchloraemic acidosis. The anion gap stays at 12. Compare with ketoacidosis.")},
 {q:L("Продължително повръщане. Какво се вижда на диаграмата?","Prolonged vomiting. What does the diagram show?"),opts:[L("Метаболитна ацидоза","Metabolic acidosis"),L("Метаболитна алкалоза с леко повишен P<sub>CO₂</sub>","Metabolic alkalosis with slightly raised P<sub>CO₂</sub>"),L("Респираторна алкалоза","Respiratory alkalosis")],a:1,set:{pre:"vom"},
  expl:L("Губи се HCl и HCO₃⁻ расте до ≈ 34 mmol/L. Дишането компенсира слабо: P<sub>CO₂</sub> ≈ 46 mmHg (≈ +0,7 на 1 mmol/L HCO₃⁻). Cl⁻ пада.","HCl is lost and HCO₃⁻ rises to ≈ 34 mmol/L. Breathing compensates weakly: P<sub>CO₂</sub> ≈ 46 mmHg (≈ +0.7 per 1 mmol/L of HCO₃⁻). Cl⁻ falls.")},
 {q:L("Отравяне със салицилати. Защо pH е почти нормално?","Salicylate poisoning. Why is pH almost normal?"),opts:[L("Нарушение няма","There is no disorder"),L("Двете нарушения се неутрализират — респираторна алкалоза + метаболитна ацидоза","The two disorders cancel out — respiratory alkalosis + metabolic acidosis"),L("Бъбреците са компенсирали напълно","The kidneys have compensated fully")],a:1,set:{pre:"sal"},
  expl:L("Салицилатите стимулират дихателния център (P<sub>CO₂</sub> 22) и едновременно трупат органични киселини (HCO₃⁻ ≈ 14, AG 22). Нормално pH при абнормни стойности = смесено нарушение.","Salicylates stimulate the respiratory centre (P<sub>CO₂</sub> 22) and at the same time organic acids accumulate (HCO₃⁻ ≈ 14, AG 22). Normal pH with abnormal values = mixed disorder.")}
];
// верният отговор не стои винаги на едно и също място
const mv=(q,to)=>{const o=q.opts.slice(),x=o[q.a];o[q.a]=o[to];o[to]=x;q.opts=o;q.a=to};
[1,2,0,2,0,1].forEach((to,i)=>mv(EXP[i],to));

// ---------- ИЗГЛЕД ----------
function view(main){
  S.p=M.params0();S.s=M.init(S.p);S.d=M.derived(S.s,S.p);
  let btns=[];
  const sync=k=>btns.forEach(b=>{const on=b.dataset.pre===k;if(b.__on!==on){b.__on=on;b.classList.toggle("primary",on);b.setAttribute("aria-pressed",on?"true":"false")}});
  mkSim(main,{key:ID,h2:L("Киселинно-алкален баланс: Хендерсон–Хаселбалх и диаграма на Давенпорт","Acid–base balance: Henderson–Hasselbalch and the Davenport diagram"),
    lead:L("От кръвта до бъбрека: бикарбонатният буфер, еритроцитът, дишането и тубулните клетки, които пазят pH 7,40. Под 3D сцената е диаграмата на Давенпорт на живо: промени дишането или метаболитния товар и включи компенсацията.","From blood to kidney: the bicarbonate buffer, the red cell, breathing and the tubular cells that keep pH at 7.40. Below the 3D scene is a live Davenport diagram: change breathing or the metabolic load and switch on compensation."),
    ch:350,cw:640,sl:SL,pre:PRE,exp:EXP,
    calc:p=>{S.p={pco:p.pco,comp:p.comp,hb:p.hb,U:p.U,L:p.L,V:p.V};S.d=M.derived(S.s,S.p);sync(p.pre);return S.d},
    stats,note,draw,
    legend:LEG.map(x=>`<span><i style="background:${x[0]}"></i>${T_(x[1])}</span>`).join("")});
  const card=main.querySelector(".card");if(!card)return;
  const q=s=>card.querySelector(s),sel=q("#zPre");
  // бутони за основните нарушения (ползват списъка на mkSim)
  const row=document.createElement("div");row.className="btns";row.setAttribute("role","group");row.setAttribute("aria-label",T_(TX.preAria));row.style.cssText="gap:8px;margin-top:8px";
  row.innerHTML=BT.map(b=>`<button class="b" data-pre="${b[0]}" aria-pressed="false" style="min-height:44px">${b[1]}</button>`).join("");
  btns=[...row.querySelectorAll("button")];
  btns.forEach(b=>b.onclick=()=>{if(!sel)return;sel.value=b.dataset.pre;if(sel.onchange)sel.onchange()});
  if(sel){sel.style.minHeight="44px";sel.parentNode.after(row);sync(sel.value)}
  // хемоглобинът (шестият плъзгач) е в сгъваем блок: видими остават 5
  const hbc=q("#zc2")&&q("#zc2").lastElementChild;
  if(hbc){const dt=document.createElement("details");dt.innerHTML=`<summary style="min-height:44px;box-sizing:border-box;padding:12px 0;cursor:pointer;color:var(--muted);font-weight:600">${TX.more}</summary>`;hbc.replaceWith(dt);dt.appendChild(hbc)}
  // ред: пресети → плъзгачи → статистики → диаграма → легенда → бележки
  [".zsl","#zS",".zscroll",".zhint",".legend","#zN","#zD"].forEach(s=>{const e=q(s);if(e)card.appendChild(e)});
  const zs=q(".zsl");if(zs)zs.style.marginTop="10px";
  // 3D: етапите (пише ги acidbase-3d.js); тук само се монтира
  if(!(window.SEC3D&&SEC3D[ID]))return;
  const box=document.createElement("div");
  const h=innerWidth<=700?Math.min(460,Math.round(innerHeight*0.62)):460;
  box.innerHTML=typeof wrap3D==="function"?wrap3D("w3"+ID,h):`<div id="w3${ID}" style="height:${h}px"></div>`;
  const w3=box.firstElementChild;card.parentNode.insertBefore(w3,card);
  const get=()=>Object.assign({},S.s,S.d,{p:S.p});
  try{const stop=SEC3D[ID].mount(w3,get);if(typeof stop==="function")(window.__cleanups=window.__cleanups||[]).push(stop)}catch(e){console.error(e)}
}

// ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
const li=a=>"<ul>"+a.map(x=>`<li>${x}</li>`).join("")+"</ul>";
const fig=k=>{try{return typeof BF!=="undefined"&&BF[k]?BF[k]():undefined}catch(e){return undefined}};
const book={
 title:L("Киселинно-алкален баланс: Хендерсон–Хаселбалх и диаграма на Давенпорт","Acid–base balance: Henderson–Hasselbalch and the Davenport diagram"),
 lead:L("Свободният H⁺ в кръвта е само около 40 nmol/L, но от него зависи работата на всички ензими. Пазят го три системи: буферите, дишането и бъбреците.","Free H⁺ in blood is only about 40 nmol/L, yet every enzyme depends on it. Three systems guard it: the buffers, breathing and the kidneys."),
 adv:L("Guyton & Hall, 14 изд., гл. 31, 40–42; Boron & Boulpaep, гл. 28 и 39; Berend et al., NEJM 2014","Guyton & Hall, 14th ed., ch. 31, 40–42; Boron & Boulpaep, ch. 28 and 39; Berend et al., NEJM 2014"),
 secs:[
  {h:L("Цел","Goal"),html:"<p>"+L("Да разчиташ кръвно-газов анализ: да познаеш първичното нарушение по pH, P<sub>CO₂</sub> и HCO₃⁻, да провериш дали компенсацията е очакваната и да обясниш какво правят еритроцитът, дихателният център и тубулните клетки.","To read a blood gas: to identify the primary disorder from pH, P<sub>CO₂</sub> and HCO₃⁻, to check whether compensation is as expected, and to explain what the red cell, the respiratory centre and the tubular cells do.")+"</p>"},
  {h:L("Норма","Normal values"),html:li([
   L("Артериална кръв: pH <b>7,40</b> (7,35–7,45); венозната е ≈ 7,35. Животът е възможен за часове само между ≈ 6,8 и 8,0.","Arterial blood: pH <b>7.40</b> (7.35–7.45); venous blood is ≈ 7.35. Life is possible for hours only between ≈ 6.8 and 8.0."),
   L("P<sub>CO₂</sub> 40 mmHg (35–45); HCO₃⁻ 24 mmol/L (22–26); свободен H⁺ ≈ 40 nmol/L.","P<sub>CO₂</sub> 40 mmHg (35–45); HCO₃⁻ 24 mmol/L (22–26); free H⁺ ≈ 40 nmol/L."),
   L("Разтворен CO₂ = 0,03 × 40 = 1,2 mmol/L; съотношение HCO₃⁻ : CO₂ = 20 : 1.","Dissolved CO₂ = 0.03 × 40 = 1.2 mmol/L; the ratio HCO₃⁻ : CO₂ = 20 : 1."),
   L("Анионна разлика Na⁺ − (Cl⁻ + HCO₃⁻) = 8–16 mmol/L; излишък на основи (BE) 0 ± 2 mmol/L.","Anion gap Na⁺ − (Cl⁻ + HCO₃⁻) = 8–16 mmol/L; base excess (BE) 0 ± 2 mmol/L."),
   L("Обмяната дава ≈ 15 000 mmol CO₂ на ден (летлива киселина, издишва се) и ≈ 80 mmol нелетливи киселини (сярна, фосфорна, органични), които отделят само бъбреците.","Metabolism yields ≈ 15 000 mmol of CO₂ per day (a volatile acid, breathed out) and ≈ 80 mmol of non-volatile acids (sulphuric, phosphoric, organic) that only the kidneys can excrete.")])},
  {h:L("Механизъм: буфери и уравнение на Хендерсон–Хаселбалх","Mechanism: buffers and the Henderson–Hasselbalch equation"),fig:fig("zHH"),html:li([
   L("pH = 6,1 + log([HCO₃⁻] / 0,03 × P<sub>CO₂</sub>). pH зависи от <b>съотношението</b>, не от количествата: 24 / 1,2 = 20 и log 20 = 1,3.","pH = 6.1 + log([HCO₃⁻] / 0.03 × P<sub>CO₂</sub>). pH depends on the <b>ratio</b>, not on the amounts: 24 / 1.2 = 20 and log 20 = 1.3."),
   L("Бикарбонатният буфер има pK 6,1, далеч от 7,4, но е най-важният извън клетките, защото двете му съставки се управляват отделно: CO₂ от белите дробове, HCO₃⁻ от бъбреците.","The bicarbonate buffer has a pK of 6.1, far from 7.4, yet it is the most important one outside the cells because its two components are controlled separately: CO₂ by the lungs and HCO₃⁻ by the kidneys."),
   L("Небикарбонатните буфери са хемоглобинът, плазмените белтъци и фосфатът (pK 6,8). Те определят наклона на буферната линия в диаграмата на Давенпорт.","The non-bicarbonate buffers are haemoglobin, plasma proteins and phosphate (pK 6.8). They set the slope of the buffer line in the Davenport diagram."),
   L("В еритроцита карбоанхидразата превръща CO₂ в H⁺ и HCO₃⁻. H⁺ се свързва с хемоглобина, а HCO₃⁻ излиза през band 3 срещу Cl⁻ (хлориден обмен). Така ≈ 70 % от CO₂ се пренася като HCO₃⁻.","In the red cell carbonic anhydrase converts CO₂ into H⁺ and HCO₃⁻. H⁺ binds to haemoglobin and HCO₃⁻ leaves through band 3 in exchange for Cl⁻ (the chloride shift). In this way ≈ 70 % of CO₂ is carried as HCO₃⁻."),
   L("Диаграма на Давенпорт: HCO₃⁻ спрямо pH. Респираторните нарушения движат точката по буферната линия, метаболитните — по изобарата на P<sub>CO₂</sub>.","Davenport diagram: HCO₃⁻ against pH. Respiratory disorders move the point along the buffer line, metabolic disorders along the P<sub>CO₂</sub> isobar.")])},
  {h:L("Регулация: три линии на защита","Regulation: three lines of defence"),fig:fig("zBuf"),html:li([
   L("<b>Буферите</b> действат за части от секундата. Те не отстраняват киселината, само я свързват.","<b>Buffers</b> act within a fraction of a second. They do not remove the acid, they only bind it."),
   L("<b>Дишането</b> отговаря за минути. H⁺ и CO₂ дразнят централните хеморецептори в продълговатия мозък и периферните в каротидните телца; вентилацията се променя и с нея P<sub>CO₂</sub>. Ефективността е 50–75 %.","<b>Breathing</b> responds within minutes. H⁺ and CO₂ stimulate the central chemoreceptors in the medulla and the peripheral ones in the carotid bodies; ventilation changes and P<sub>CO₂</sub> with it. The response is 50–75 % effective."),
   L("<b>Бъбреците</b> действат за часове до дни, но единствени отстраняват нелетливите киселини и образуват нов HCO₃⁻.","<b>The kidneys</b> act over hours to days, but they alone remove the non-volatile acids and generate new HCO₃⁻."),
   L("Компенсацията променя другата величина в <b>същата посока</b> като първичната. pH се приближава към 7,40, но не го достига и не го преминава.","Compensation changes the other variable in the <b>same direction</b> as the primary one. pH approaches 7.40 but neither reaches nor crosses it.")])},
  {h:L("Регулация: бъбрекът","Regulation: the kidney"),fig:fig("zTub"),html:li([
   L("Проксимален тубул: NHE3 изнася H⁺ срещу Na⁺; H⁺ и филтрираният HCO₃⁻ дават CO₂ и вода (карбоанхидраза IV); HCO₃⁻ излиза към кръвта с NBCe1. Тук се връщат 80–90 % от ≈ 4320 mmol филтриран HCO₃⁻ на ден.","Proximal tubule: NHE3 extrudes H⁺ in exchange for Na⁺; H⁺ and filtered HCO₃⁻ form CO₂ and water (carbonic anhydrase IV); HCO₃⁻ leaves to the blood via NBCe1. Here 80–90 % of the ≈ 4320 mmol of HCO₃⁻ filtered each day is reclaimed."),
   L("Интеркаларните клетки тип A в събирателния канал изпомпват H⁺ с H⁺-ATP-аза и H⁺/K⁺-ATP-аза. Урината не става по-кисела от pH ≈ 4,5.","Type A intercalated cells in the collecting duct pump H⁺ out with the H⁺-ATPase and the H⁺/K⁺-ATPase. Urine cannot become more acid than pH ≈ 4.5."),
   L("Затова H⁺ се отделя свързан: с фосфат (титруема киселинност) и с амоняк като NH₄⁺. Един глутамин дава 2 NH₄⁺ и 2 нови HCO₃⁻. При хронична ацидоза NH₄⁺ расте до ≈ 500 mmol на ден.","H⁺ is therefore excreted bound: to phosphate (titratable acidity) and to ammonia as NH₄⁺. One glutamine yields 2 NH₄⁺ and 2 new HCO₃⁻. In chronic acidosis NH₄⁺ rises to ≈ 500 mmol per day."),
   L("Нетна екскреция на киселини = NH₄⁺ + титруема киселинност − HCO₃⁻ в урината. Всеки отделен H⁺ означава един нов HCO₃⁻ в кръвта.","Net acid excretion = NH₄⁺ + titratable acidity − urinary HCO₃⁻. Every H⁺ excreted means one new HCO₃⁻ in the blood."),
   L("При алкалоза интеркаларните клетки тип B секретират HCO₃⁻ в урината чрез пендрин срещу Cl⁻.","In alkalosis type B intercalated cells secrete HCO₃⁻ into the urine through pendrin in exchange for Cl⁻.")])},
  {h:L("Клиника: четирите нарушения и очакваната компенсация","Clinical: the four disorders and expected compensation"),html:li([
   L("<b>Респираторна ацидоза</b> (P<sub>CO₂</sub> ↑: хиповентилация, ХОББ, опиати). HCO₃⁻ расте с 1 mmol/L на 10 mmHg остро и с 3,5–4 хронично.","<b>Respiratory acidosis</b> (P<sub>CO₂</sub> ↑: hypoventilation, COPD, opioids). HCO₃⁻ rises by 1 mmol/L per 10 mmHg acutely and by 3.5–4 chronically."),
   L("<b>Респираторна алкалоза</b> (P<sub>CO₂</sub> ↓: тревожност, височина, салицилати). HCO₃⁻ пада с 2 mmol/L на 10 mmHg остро и с 4–5 хронично.","<b>Respiratory alkalosis</b> (P<sub>CO₂</sub> ↓: anxiety, altitude, salicylates). HCO₃⁻ falls by 2 mmol/L per 10 mmHg acutely and by 4–5 chronically."),
   L("<b>Метаболитна ацидоза</b> (HCO₃⁻ ↓). Очакван P<sub>CO₂</sub> = 1,5 × HCO₃⁻ + 8 ± 2 mmHg (формула на Winter). По-висок P<sub>CO₂</sub> означава и респираторна ацидоза, по-нисък — и респираторна алкалоза.","<b>Metabolic acidosis</b> (HCO₃⁻ ↓). Expected P<sub>CO₂</sub> = 1.5 × HCO₃⁻ + 8 ± 2 mmHg (Winter's formula). A higher P<sub>CO₂</sub> means an added respiratory acidosis, a lower one an added respiratory alkalosis."),
   L("Анионната разлика дели метаболитните ацидози: повишена при кетоацидоза, лактат, уремия и отрови (метанол, етиленгликол, салицилати); нормална при диария и тубулна ацидоза, когато Cl⁻ се покачва.","The anion gap divides the metabolic acidoses: raised in ketoacidosis, lactate, uraemia and poisons (methanol, ethylene glycol, salicylates); normal in diarrhoea and tubular acidosis, when Cl⁻ rises."),
   L("<b>Метаболитна алкалоза</b> (HCO₃⁻ ↑: повръщане, диуретици, излишък на алдостерон). P<sub>CO₂</sub> расте с ≈ 0,7 mmHg на 1 mmol/L HCO₃⁻. Обемният дефицит и хипокалиемията я поддържат.","<b>Metabolic alkalosis</b> (HCO₃⁻ ↑: vomiting, diuretics, aldosterone excess). P<sub>CO₂</sub> rises by ≈ 0.7 mmHg per 1 mmol/L of HCO₃⁻. Volume depletion and hypokalaemia maintain it."),
   L("Нормално pH при силно абнормни P<sub>CO₂</sub> и HCO₃⁻ означава смесено нарушение, например при отравяне със салицилати.","A normal pH with markedly abnormal P<sub>CO₂</sub> and HCO₃⁻ means a mixed disorder, as in salicylate poisoning.")])}
 ],
 key:[
  L("Норма: pH 7,40; P<sub>CO₂</sub> 40 mmHg; HCO₃⁻ 24 mmol/L; съотношение 20 : 1; H⁺ 40 nmol/L.","Normal: pH 7.40; P<sub>CO₂</sub> 40 mmHg; HCO₃⁻ 24 mmol/L; ratio 20 : 1; H⁺ 40 nmol/L."),
  L("pH = 6,1 + log(HCO₃⁻ / 0,03 × P<sub>CO₂</sub>). Първичен P<sub>CO₂</sub> → респираторно, първичен HCO₃⁻ → метаболитно нарушение.","pH = 6.1 + log(HCO₃⁻ / 0.03 × P<sub>CO₂</sub>). Primary P<sub>CO₂</sub> → respiratory, primary HCO₃⁻ → metabolic disorder."),
  L("Буфери (секунди) → дишане (минути) → бъбреци (дни). Компенсацията не достига и не преминава 7,40.","Buffers (seconds) → breathing (minutes) → kidneys (days). Compensation neither reaches nor crosses 7.40."),
  L("Метаболитна ацидоза: очакван P<sub>CO₂</sub> = 1,5 × HCO₃⁻ + 8 ± 2. Анионна разлика 8–16 mmol/L: ↑ при кетотела, лактат, уремия, отрови.","Metabolic acidosis: expected P<sub>CO₂</sub> = 1.5 × HCO₃⁻ + 8 ± 2. Anion gap 8–16 mmol/L: ↑ with ketone bodies, lactate, uraemia, poisons."),
  L("Бъбрекът връща HCO₃⁻ в проксималния тубул, а H⁺ отделя като NH₄⁺ и с фосфата; при алкалоза клетките тип B секретират HCO₃⁻.","The kidney reclaims HCO₃⁻ in the proximal tubule and excretes H⁺ as NH₄⁺ and with phosphate; in alkalosis type B cells secrete HCO₃⁻.")]
};
const tests=[
 {q:L("Какво е нормалното съотношение HCO₃⁻ : разтворен CO₂ в артериалната кръв?","What is the normal ratio of HCO₃⁻ to dissolved CO₂ in arterial blood?"),opts:["1 : 1","10 : 1","20 : 1","40 : 1"],a:2,
  expl:L("24 mmol/L : (0,03 × 40 = 1,2 mmol/L) = 20. log 20 = 1,3 и pH = 6,1 + 1,3 = 7,4.","24 mmol/L : (0.03 × 40 = 1.2 mmol/L) = 20. log 20 = 1.3 and pH = 6.1 + 1.3 = 7.4.")},
 {q:L("Коя система реагира най-бързо на внезапно добавена киселина?","Which system responds fastest to a sudden acid load?"),opts:[L("Бъбреците","The kidneys"),L("Дишането","Breathing"),L("Химичните буфери","The chemical buffers"),L("Черният дроб","The liver")],a:2,
  expl:L("Буферите действат за части от секундата, дишането — за минути, бъбреците — за часове до дни. Само бъбреците обаче отстраняват нелетливите киселини.","Buffers act within a fraction of a second, breathing within minutes, the kidneys over hours to days. Only the kidneys, however, remove the non-volatile acids.")},
 {q:L("pH 7,25; P<sub>CO₂</sub> 60 mmHg; HCO₃⁻ 26 mmol/L. Какво е нарушението?","pH 7.25; P<sub>CO₂</sub> 60 mmHg; HCO₃⁻ 26 mmol/L. What is the disorder?"),opts:[L("Остра респираторна ацидоза","Acute respiratory acidosis"),L("Метаболитна ацидоза","Metabolic acidosis"),L("Метаболитна алкалоза","Metabolic alkalosis"),L("Хронична респираторна ацидоза","Chronic respiratory acidosis")],a:0,
  expl:L("P<sub>CO₂</sub> е висок, а HCO₃⁻ е покачен само с 2 mmol/L (≈ 1 на 10 mmHg). Това е буферният отговор, без бъбречна компенсация. При хронична HCO₃⁻ би бил ≈ 31–32.","P<sub>CO₂</sub> is high, while HCO₃⁻ is up by only 2 mmol/L (≈ 1 per 10 mmHg). This is the buffer response, without renal compensation. In the chronic form HCO₃⁻ would be ≈ 31–32.")},
 {q:L("pH 7,30; P<sub>CO₂</sub> 28 mmHg; HCO₃⁻ 13 mmol/L. Какво е нарушението?","pH 7.30; P<sub>CO₂</sub> 28 mmHg; HCO₃⁻ 13 mmol/L. What is the disorder?"),opts:[L("Респираторна алкалоза","Respiratory alkalosis"),L("Метаболитна ацидоза с адекватна дихателна компенсация","Metabolic acidosis with adequate respiratory compensation"),L("Респираторна ацидоза","Respiratory acidosis"),L("Метаболитна алкалоза","Metabolic alkalosis")],a:1,
  expl:L("Ниският HCO₃⁻ е първичен, защото pH е кисело. По Winter очакваният P<sub>CO₂</sub> е 1,5 × 13 + 8 = 27,5 ± 2 — измереният 28 е в него.","The low HCO₃⁻ is primary because pH is acid. By Winter's formula the expected P<sub>CO₂</sub> is 1.5 × 13 + 8 = 27.5 ± 2 — the measured 28 lies within it.")},
 {q:L("Пациент с метаболитна ацидоза има HCO₃⁻ 12 mmol/L и P<sub>CO₂</sub> 40 mmHg. Какво означава това?","A patient with metabolic acidosis has HCO₃⁻ 12 mmol/L and P<sub>CO₂</sub> 40 mmHg. What does this mean?"),opts:[L("Нормална дихателна компенсация","Normal respiratory compensation"),L("Съпътстваща респираторна ацидоза — дишането не компенсира","Coexisting respiratory acidosis — breathing is not compensating"),L("Съпътстваща респираторна алкалоза","Coexisting respiratory alkalosis"),L("Лабораторна грешка, такава комбинация е невъзможна","A laboratory error, such a combination is impossible")],a:1,
  expl:L("Очакваният P<sub>CO₂</sub> е 1,5 × 12 + 8 = 26 ± 2 mmHg. P<sub>CO₂</sub> 40 е много над него — CO₂ се задържа, значи има и второ, респираторно нарушение.","The expected P<sub>CO₂</sub> is 1.5 × 12 + 8 = 26 ± 2 mmHg. A P<sub>CO₂</sub> of 40 is far above it — CO₂ is being retained, so there is a second, respiratory disorder.")},
 {q:L("Хронична респираторна ацидоза с P<sub>CO₂</sub> 60 mmHg. Какъв HCO₃⁻ се очаква след няколко дни?","Chronic respiratory acidosis with P<sub>CO₂</sub> 60 mmHg. What HCO₃⁻ is expected after a few days?"),opts:["≈ 24 mmol/L","≈ 26 mmol/L","≈ 31 mmol/L","≈ 45 mmol/L"],a:2,
  expl:L("Бъбреците задържат ≈ 3,5–4 mmol/L HCO₃⁻ на всеки 10 mmHg: 24 + 2 × 3,5 = 31. 26 е острата стойност (+1 на 10 mmHg).","The kidneys retain ≈ 3.5–4 mmol/L of HCO₃⁻ for every 10 mmHg: 24 + 2 × 3.5 = 31. 26 is the acute value (+1 per 10 mmHg).")},
 {q:L("При кое състояние анионната разлика е нормална?","In which condition is the anion gap normal?"),opts:[L("Диабетна кетоацидоза","Diabetic ketoacidosis"),L("Лактатна ацидоза","Lactic acidosis"),L("Диария","Diarrhoea"),L("Отравяне с метанол","Methanol poisoning")],a:2,
  expl:L("При диария се губи HCO₃⁻ и мястото му заема Cl⁻ — хиперхлоремична ацидоза. Анионната разлика расте само при натрупване на неизмерени аниони (кетотела, лактат, формиат).","In diarrhoea HCO₃⁻ is lost and Cl⁻ takes its place — hyperchloraemic acidosis. The anion gap rises only when unmeasured anions accumulate (ketone bodies, lactate, formate).")},
 {q:L("Къде се реабсорбира по-голямата част от филтрирания HCO₃⁻?","Where is most of the filtered HCO₃⁻ reabsorbed?"),opts:[L("В проксималния тубул","In the proximal tubule"),L("В низходящото коляно на бримката","In the descending limb of the loop"),L("В събирателния канал","In the collecting duct"),L("В гломерула","In the glomerulus")],a:0,
  expl:L("80–90 % се връщат в проксималния тубул чрез NHE3 и карбоанхидраза; ≈ 10 % в дебелия възходящ сегмент, а останалото — в дисталните части.","80–90 % is reclaimed in the proximal tubule via NHE3 and carbonic anhydrase; ≈ 10 % in the thick ascending limb and the rest in the distal segments.")},
 {q:L("С кой буфер се отделя по-голямата част от H⁺ в урината при хронична ацидоза?","With which buffer is most urinary H⁺ excreted in chronic acidosis?"),opts:[L("Бикарбонат","Bicarbonate"),L("Фосфат","Phosphate"),L("Амоняк (NH₄⁺)","Ammonia (NH₄⁺)"),L("Белтъци","Proteins")],a:2,
  expl:L("Образуването на NH₄⁺ от глутамин се усилва за дни и може да стигне ≈ 500 mmol/ден. Фосфатът е ограничен: в урината има само ≈ 30–40 mmol/ден.","NH₄⁺ production from glutamine increases over days and can reach ≈ 500 mmol/day. Phosphate is limited: urine contains only ≈ 30–40 mmol/day.")},
 {q:L("Колко нови HCO₃⁻ дава метаболизмът на една молекула глутамин в проксималния тубул?","How many new HCO₃⁻ does the metabolism of one glutamine molecule yield in the proximal tubule?"),opts:["0","1","2","4"],a:2,
  expl:L("Глутамин → 2 NH₄⁺ + 2 HCO₃⁻. NH₄⁺ отива в урината, а двата HCO₃⁻ — в кръвта като нов бикарбонат.","Glutamine → 2 NH₄⁺ + 2 HCO₃⁻. NH₄⁺ goes into the urine and the two HCO₃⁻ into the blood as new bicarbonate.")},
 {q:L("Колко е минималното pH на урината?","What is the minimum urine pH?"),opts:["≈ 1,0","≈ 4,5","≈ 6,8","≈ 7,4"],a:1,
  expl:L("H⁺-ATP-азата създава градиент около 900 пъти спрямо плазмата — до pH ≈ 4,5. Затова H⁺ се отделя свързан с фосфат и амоняк.","The H⁺-ATPase builds a gradient of about 900-fold relative to plasma — down to pH ≈ 4.5. H⁺ is therefore excreted bound to phosphate and ammonia.")},
 {q:L("Какво става с Cl⁻ в еритроцита, когато кръвта мине през тъканен капиляр?","What happens to Cl⁻ in the red cell as blood passes through a tissue capillary?"),opts:[L("Излиза от клетката","It leaves the cell"),L("Влиза в клетката срещу излизащ HCO₃⁻","It enters the cell in exchange for HCO₃⁻ leaving"),L("Не се променя","It does not change"),L("Свързва се с хемоглобина вместо O₂","It binds to haemoglobin in place of O₂")],a:1,
  expl:L("Карбоанхидразата превръща CO₂ в H⁺ + HCO₃⁻. HCO₃⁻ излиза през band 3, а Cl⁻ влиза 1 : 1 — хлоридният обмен. Затова Cl⁻ във венозните еритроцити е по-висок.","Carbonic anhydrase converts CO₂ into H⁺ + HCO₃⁻. HCO₃⁻ leaves through band 3 and Cl⁻ enters 1 : 1 — the chloride shift. This is why Cl⁻ is higher in venous red cells.")},
 {q:L("Кои клетки на събирателния канал изхвърлят HCO₃⁻ при метаболитна алкалоза?","Which collecting duct cells excrete HCO₃⁻ in metabolic alkalosis?"),opts:[L("Главните клетки","Principal cells"),L("Интеркаларните клетки тип A","Type A intercalated cells"),L("Интеркаларните клетки тип B","Type B intercalated cells"),L("Подоцитите","Podocytes")],a:2,
  expl:L("В клетките тип B пендринът е апикално и секретира HCO₃⁻ срещу Cl⁻, а H⁺-ATP-азата е базолатерално. Тип A правят обратното — секретират H⁺.","In type B cells pendrin is apical and secretes HCO₃⁻ in exchange for Cl⁻, while the H⁺-ATPase is basolateral. Type A cells do the opposite — they secrete H⁺.")},
 {q:L("pH 7,40; P<sub>CO₂</sub> 22 mmHg; HCO₃⁻ 13 mmol/L при отравяне със салицилати. Какво е това?","pH 7.40; P<sub>CO₂</sub> 22 mmHg; HCO₃⁻ 13 mmol/L in salicylate poisoning. What is this?"),opts:[L("Норма","Normal"),L("Компенсирана метаболитна ацидоза","Compensated metabolic acidosis"),L("Смесено нарушение: респираторна алкалоза + метаболитна ацидоза","Mixed disorder: respiratory alkalosis + metabolic acidosis"),L("Хронична респираторна алкалоза","Chronic respiratory alkalosis")],a:2,
  expl:L("Компенсацията никога не връща pH точно до 7,40. Нормално pH при силно абнормни P<sub>CO₂</sub> и HCO₃⁻ означава две нарушения в противоположни посоки.","Compensation never returns pH exactly to 7.40. A normal pH with markedly abnormal P<sub>CO₂</sub> and HCO₃⁻ means two disorders in opposite directions.")}
];
// въпросите с подредени числа пазят реда си; при останалите верният отговор е преместен
[2,0,3,1,0,2,3,1,0,2,1,3,1,2].forEach((to,i)=>mv(tests[i],to));
const gl=[
 {t:L("Ацидоза и алкалоза","Acidosis and alkalosis"),re:"ацидоз[а-я]*|алкалоз[а-я]*|ацидеми[а-я]*|алкалеми[а-я]*",d:L("Ацидоза е процес, който понижава pH под 7,35; алкалоза — над 7,45. Респираторни (дихателни) са при първична промяна на P<sub>CO₂</sub>, метаболитни — при първична промяна на HCO₃⁻.","Acidosis is a process that lowers pH below 7.35; alkalosis raises it above 7.45. They are respiratory when P<sub>CO₂</sub> changes primarily and metabolic when HCO₃⁻ changes primarily.")},
 {t:L("Уравнение на Хендерсон–Хаселбалх","Henderson–Hasselbalch equation"),re:"Хендерсон[–-]Хаселбалх",d:L("pH = pK + log([основа]/[киселина]). За бикарбонатния буфер: pH = 6,1 + log(HCO₃⁻ / 0,03 × P<sub>CO₂</sub>).","pH = pK + log([base]/[acid]). For the bicarbonate buffer: pH = 6.1 + log(HCO₃⁻ / 0.03 × P<sub>CO₂</sub>).")},
 {t:L("Диаграма на Давенпорт","Davenport diagram"),re:"Давенпорт",d:L("Графика на HCO₃⁻ спрямо pH с изобари на P<sub>CO₂</sub>. Респираторните нарушения движат точката по буферната линия, метаболитните — по изобарата.","A plot of HCO₃⁻ against pH with P<sub>CO₂</sub> isobars. Respiratory disorders move the point along the buffer line, metabolic disorders along the isobar.")},
 {t:L("Анионна разлика","Anion gap"),re:"анион[а-я]* разлик[а-я]*",d:L("Na⁺ − (Cl⁻ + HCO₃⁻); норма 8–16 mmol/L. Повишена е при неизмерени аниони (кетотела, лактат, уремия, отрови), нормална — при загуба на HCO₃⁻ с покачване на Cl⁻.","Na⁺ − (Cl⁻ + HCO₃⁻); normal 8–16 mmol/L. It is raised with unmeasured anions (ketone bodies, lactate, uraemia, poisons) and normal when HCO₃⁻ is lost and Cl⁻ rises.")},
 {t:L("Компенсация","Compensation"),re:"компенсаци[а-я]*|компенсира[а-я]*",d:L("Вторична промяна на P<sub>CO₂</sub> (от дишането) или на HCO₃⁻ (от бъбреците) в същата посока като първичната, която връща pH към нормата, без да я достига.","A secondary change in P<sub>CO₂</sub> (by breathing) or in HCO₃⁻ (by the kidneys) in the same direction as the primary change; it returns pH towards normal without reaching it.")},
 {t:L("Формула на Winter","Winter's formula"),re:"Winter",d:L("Очакван P<sub>CO₂</sub> при метаболитна ацидоза: 1,5 × HCO₃⁻ + 8 ± 2 mmHg. Отклонение от него означава второ, респираторно нарушение.","Expected P<sub>CO₂</sub> in metabolic acidosis: 1.5 × HCO₃⁻ + 8 ± 2 mmHg. A deviation from it means a second, respiratory disorder.")},
 {t:L("Излишък на основи (BE)","Base excess (BE)"),re:"излиш[а-я]* на основи|\\bBE\\b",d:L("Количеството силна киселина, нужно да върне 1 L кръв до pH 7,4 при P<sub>CO₂</sub> 40 mmHg. Мери метаболитната компонента; норма ±2 mmol/L.","The amount of strong acid needed to return 1 L of blood to pH 7.4 at a P<sub>CO₂</sub> of 40 mmHg. It measures the metabolic component; normal ±2 mmol/L.")},
 {t:L("Карбоанхидраза","Carbonic anhydrase"),re:"карбоанхидраз[а-я]*",d:L("Цинков ензим в еритроцитите и тубулните клетки, който ускорява CO₂ + H₂O ⇌ H₂CO₃ хиляди пъти. Инхибира се от ацетазоламид.","A zinc enzyme in red cells and tubular cells that speeds up CO₂ + H₂O ⇌ H₂CO₃ thousands of times. It is inhibited by acetazolamide.")},
 {t:L("Хлориден обмен","Chloride shift"),re:"хлорид[а-я]* (обмен|изместван)[а-я]*|Cl⁻ shift",d:L("Обмен на HCO₃⁻ срещу Cl⁻ през band 3 (AE1) на еритроцита. В тъканите HCO₃⁻ излиза и Cl⁻ влиза; в белите дробове — обратно.","Exchange of HCO₃⁻ for Cl⁻ through band 3 (AE1) of the red cell. In the tissues HCO₃⁻ leaves and Cl⁻ enters; in the lungs the reverse.")},
 {t:L("Интеркаларни клетки","Intercalated cells"),re:"интеркаларн[а-я]* клет[а-я]*",d:L("Клетки в късния дистален тубул и събирателния канал. Тип A секретират H⁺ (H⁺-ATP-аза, H⁺/K⁺-ATP-аза) и връщат нов HCO₃⁻; тип B секретират HCO₃⁻ чрез пендрин.","Cells of the late distal tubule and collecting duct. Type A secrete H⁺ (H⁺-ATPase, H⁺/K⁺-ATPase) and return new HCO₃⁻; type B secrete HCO₃⁻ through pendrin.")},
 {t:L("Пендрин","Pendrin"),re:"пендрин[а-я]*",d:L("Cl⁻/HCO₃⁻ обменник (SLC26A4) в апикалната мембрана на интеркаларните клетки тип B. Секретира HCO₃⁻ в урината при алкалоза.","A Cl⁻/HCO₃⁻ exchanger (SLC26A4) in the apical membrane of type B intercalated cells. It secretes HCO₃⁻ into the urine in alkalosis.")},
 {t:L("Амониев йон и титруема киселинност","Ammonium and titratable acidity"),re:"NH₄⁺|амони[а-я]*|амоня[а-я]*|титруем[а-я]* киселинност",d:L("H⁺ се изхвърля с урината свързан с NH₃ (NH₄⁺, от глутамин) и с фосфат (титруема киселинност). Всеки такъв H⁺ означава един нов HCO₃⁻ в кръвта.","H⁺ is excreted in the urine bound to NH₃ (NH₄⁺, from glutamine) and to phosphate (titratable acidity). Each such H⁺ means one new HCO₃⁻ in the blood.")}
];
// заглавието на раздела: i18n.js помни липсващия превод отпреди зареждането на този файл, затова тук се поправя пряко
const TT=L("Хендерсон–Хаселбалх, диаграма на Давенпорт — PhysioNova","Henderson–Hasselbalch, Davenport diagram — PhysioNova");
const fixTitle=()=>{if(document.title===TT&&T_(book.title)!==book.title){document.title=EN[TT];if(window.__miss)window.__miss.delete(TT)}};   // преводът вече е приложен
try{const te=document.querySelector("title");if(te&&window.MutationObserver)new MutationObserver(fixTitle).observe(te,{childList:true,characterData:true,subtree:true})}catch(e){}
zRegister(ID,{name:L("Киселинно-алкален баланс","Acid–base balance"),view,book,tests,exp:EXP,gl,en:EN});
fixTitle();
})();
