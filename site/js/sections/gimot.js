/* ===== gimot: Моторика на храносмилателния тракт — модел, изглед, урок, тест, речник =====
   Спецификация: design/topics/gimot/spec.json. Guyton & Hall 14 изд., гл. 63–64; Boron & Boulpaep гл. 41; Sanders 2006; Tougas 2000.
   Основа: GM_F, init и step на viewGiMot от js/sys2.js (1444, 1465–1467). Промени спрямо стария код (поле uncertain в spec):
   - бавната вълна е 13 mV от дъно до връх (полуамплитуда 6,5 mV; Guyton: 5–15 mV), а не 22 mV; изходното ниво е изместено (−58,4 вместо −60),
     така че на гладно дъното е ≈ −57 mV (покой −50…−60 mV), а върхът ≈ −44 mV остава под прага;
   - нов член fed (до 4 mV): ваго-вагалните и миентеричните рефлекси и гастринът при храна в стомаха; отпада при ваготомия и при силен симпатикус;
   - антралната помпа има тонична част (G0): без пикове стомахът се изпразва бавно, но не спира (ваготомия = забавяне, не застой);
   - изпразването е степенна кинетика с начална (lag) фаза: rate = R0·√gs·brake·lag·(V/600)^0,4. При 600 mL смесена храна остават
     ≈ 62 % на 60 min, ≈ 31 % на 120 min и ≈ 6 % на 240 min (Tougas 2000: ≤ 90 %, ≤ 60 %, ≤ 10 %); стомахът се изпразва докрай.
   Две времеви скали: вълните са в секунди (t), изпразването в минути след храненето (tm = 0,75·t). */
(function(){
"use strict";
const ID="gimot";
const GM_F=[3,12,8.5];            // /min: стомах, дуоденум, илеум (Guyton гл. 63)
const AMP=6.5,B0=-58.4,TH=-40;    // mV: полуамплитуда на бавната вълна; изходно ниво без нервен тонус; праг за пикове
const FED=4,G0=0.06;              // mV: хранителна фаза; отн. ед.: тонична част на антралната помпа
const R0=10,L0=0.3,TAU=30,NV=0.4; // mL/min; начален дял смляна храна; min (lag фаза); степен по обема
const TSC=0.75;                   // min изпразване на 1 s модел
const stF=(p,V,reg)=>reg===0?8*Math.min(1,V/800):3;                                     // mV, разтягане на стената
const fedF=(p,V)=>FED*Math.min(1,V/100)*Math.min(1,p.ach/30)*(1-p.sym/100);            // mV, рефлекси и гастрин при храна в стомаха
const vbF=(p,V,reg)=>B0+0.2*p.ach-0.14*p.sym+stF(p,V,reg)+fedF(p,V);                   // mV, среда на бавната вълна
const gsF=(p,V)=>G0*(1-0.9*p.sym/100)+Math.max(0,vbF(p,V,0)+AMP-TH)/8;                 // антрална помпа: тонус + пикове (винаги стомахът)
const lagF=tm=>L0+(1-L0)*(1-Math.exp(-tm/TAU));                                        // дял на храната, смлян до частици < 2 mm
const rateF=(p,V,tm)=>V>0?R0*Math.sqrt(gsF(p,V))*(1-0.85*p.fat/100)*lagF(tm)*Math.pow(V/600,NV):0;   // mL/min
const M={
 params0:()=>({reg:0,ach:45,sym:10,meal:600,fat:20,ev:""}),   // 0/1/2; %; %; mL; %; "" | "meal"
 init(p){const s={V:0,tm:0,ph:0,ten:0,Vm:-55,sq:0,t:0,spk:0,rate:0,gs:0};if(p.ev==="meal"){s.V=p.meal;s.tm=0}s.gs=gsF(p,s.V);s.rate=rateF(p,s.V,s.tm);return s},
 step(s,p,dt){                                                // dt в s (≤ 0,05)
   const f=GM_F[p.reg];s.ph+=dt*f/60;
   s.Vm=vbF(p,s.V,p.reg)+AMP*Math.sin(2*Math.PI*s.ph);
   const over=Math.max(0,s.Vm-TH);
   s.spk=over>0?1.6*over*Math.abs(Math.sin(s.ph*2*Math.PI*42/f)):0;   // пикове 1,4/s върху платото
   s.ten+=(over/8-s.ten)*Math.min(1,dt*1.2);
   const dm=dt*TSC;s.gs=gsF(p,s.V);s.rate=rateF(p,s.V,s.tm);
   s.V=Math.max(0,s.V-s.rate*dm);if(s.V<0.5){s.V=0;s.rate=0}
   s.tm+=dm;s.t+=dt;return s},
 event(s,p,k){if(k==="meal"){s.V=p.meal;s.tm=0;s.gs=gsF(p,s.V);s.rate=rateF(p,s.V,0)}return s},
 derived(s,p){const f=GM_F[p.reg],st=stF(p,s.V,p.reg),fed=fedF(p,s.V),Vb=vbF(p,s.V,p.reg),Vpk=Vb+AMP,over=Math.max(0,Vpk-TH),
   x=Math.max(-1,Math.min(1,(TH-Vb)/AMP)),brake=1-0.85*p.fat/100;
   return {f,Tsw:60/f,st,fed,Vb,Vpk,Vmin:Vb-AMP,amp:2*AMP,over,spikeOn:over>0?1:0,spkHz:over>0?1.4:0,duty:0.5-Math.asin(x)/Math.PI,
     Vtr:s.Vm+(s.spk||0),force:Math.min(100,(s.ten||0)*60),Fpk:Math.min(100,over/8*60),
     brake,lag:lagF(s.tm),kE:s.V>0?(s.rate||0)/s.V:0,Vfrac:p.meal>0?s.V/p.meal:0}}
};
(window.__M=window.__M||{})[ID]=M;
if(typeof document==="undefined"||typeof zRegister!=="function"||typeof mkSim!=="function")return;   // Node: само моделът

// ====================== БРАУЗЪР ======================
const T_=x=>(window.T?window.T(x):x),EN=(window.__EN=window.__EN||{}),L=(bg,en)=>{if(en)EN[bg]=en;return bg};
const f=(v,d)=>(Number.isFinite(v)?(typeof fmt==="function"?fmt(v,d):v.toFixed(d)):"—").replace("-","−");
const COL={vm:"#3b5bdb",force:"#c8102e",ret:"#7a4a2a",lim:"#868e96",ach:"#4c6ef5",sym:"#c2566b",cck:"#0c8599",thr:"#e8590c"};

// ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
const S=(window.__S=window.__S||{})[ID]={p:M.params0(),s:null,em:[]};
S.s=M.init(S.p);
const D_=()=>M.derived(S.s,S.p);
const pf=p=>({reg:p.reg|0,ach:p.ach,sym:p.sym,meal:p.meal,fat:p.fat,ev:S.s&&S.s.V>0?"meal":""});
const GM_N=[L("стомах","stomach"),L("дуоденум","duodenum"),L("илеум","ileum")];

const PRE={
 norm:{n:L("Смесена храна","Mixed meal"),ev:"meal",info:L("Фундусът се отпуска и поема храната (рецептивна релаксация). Перисталтичните вълни тръгват от тялото 3 пъти в минута и се засилват към антрума. В началото стомахът мели и почти не се изпразва; после всяка вълна изтласква по малко химус през пилора. Норма: след 2 h остават под 60 %, след 4 h под 10 %.","The fundus relaxes and accommodates the meal (receptive relaxation). Peristaltic waves start in the body 3 times a minute and strengthen towards the antrum. At first the stomach grinds and hardly empties; then each wave pushes a little chyme through the pylorus. Normal: less than 60 % remains after 2 h and less than 10 % after 4 h.")},
 fast:{n:L("На гладно","Fasting"),info:L("Бавните вълни продължават и на гладно, но върхът им остава под прага от −40 mV: няма пикови потенциали и няма съкращения. На всеки около 90 min този покой се прекъсва от мигриращия моторен комплекс, задействан от мотилин. Натисни „Хранене“ и сравни.","Slow waves continue during fasting, but their peak stays below the −40 mV threshold: there are no spike potentials and no contractions. About every 90 min this quiescence is interrupted by the migrating motor complex, triggered by motilin. Press “Meal” and compare.")},
 fat:{n:L("Мазна храна","Fatty meal"),set:{fat:85},ev:"meal",info:L("Мазнините в дуоденума са най-силната спирачка. CCK и ентерогастралният рефлекс отслабват антралната помпа и стягат пилора. Бавните вълни и пиковете остават, но изпразването е около три пъти по-бавно.","Fat in the duodenum is the strongest brake. CCK and the enterogastric reflex weaken the antral pump and tighten the pylorus. Slow waves and spikes persist, but emptying is about three times slower.")},
 vag:{n:L("Ваготомия / атропин","Vagotomy / atropine"),set:{ach:5},ev:"meal",info:L("Без ацетилхолин изходното ниво е по-ниско и вълните не достигат прага. Ритъмът 3 в минута остава, защото идва от клетките на Кахал. Стомахът се изпразва бавно, само от тонуса на стената: това е гастропареза, а не пълен застой.","Without acetylcholine the baseline is lower and the waves do not reach threshold. The rhythm of 3 per minute persists because it comes from the cells of Cajal. The stomach empties slowly, driven only by wall tone: this is gastroparesis, not complete stasis.")},
 sym:{n:L("Силен стрес (симпатикус)","Severe stress (sympathetic)"),set:{sym:85},ev:"meal",info:L("Норадреналинът хиперполяризира гладкия мускул, потиска ентералните неврони и стяга сфинктерите. Бавните вълни продължават далеч под прага и изпразването почти спира.","Noradrenaline hyperpolarises the smooth muscle, inhibits the enteric neurons and tightens the sphincters. Slow waves continue far below threshold and emptying almost stops.")},
 duo:{n:L("Дуоденум след хранене","Duodenum after a meal"),set:{reg:1},ev:"meal",info:L("В дуоденума бавните вълни са 12 в минута, в илеума 8–9. Сегментиращите съкращения следват този ритъм и разбъркват химуса с ензимите. Пълният стомах засилва моториката на червото (гастроентерален рефлекс).","In the duodenum slow waves occur 12 times a minute, in the ileum 8–9. Segmenting contractions follow this rhythm and mix the chyme with enzymes. A full stomach increases intestinal motility (gastroenteric reflex).")}
};
const BT=["norm","fast","fat","vag","sym"];   // бутони за състоянията; „Дуоденум“ остава в списъка
const SL=[
 {k:"reg",label:L("Участък на записа","Recording site"),min:0,max:2,step:1,value:0,show:v=>T_(GM_N[v])+" ("+String(GM_F[v]).replace(".",T_(GM_N[0])===GM_N[0]?",":".")+"/min)",hint:L("честотата на бавните вълни е различна по дължината на тракта","slow-wave frequency differs along the tract")},
 {k:"ach",label:L("Парасимпатикус (ацетилхолин)","Parasympathetic (acetylcholine)"),min:0,max:100,step:5,value:45,unit:"%",hint:L("вагус и холинергични ентерални неврони; M₃ рецептори","vagus and cholinergic enteric neurons; M₃ receptors")},
 {k:"sym",label:L("Симпатикус (норадреналин)","Sympathetic (noradrenaline)"),min:0,max:100,step:5,value:10,unit:"%",hint:L("хиперполяризира мускула и потиска ентералните неврони","hyperpolarises the muscle and inhibits enteric neurons")},
 {k:"meal",label:L("Обем на храната","Meal volume"),min:200,max:1500,step:50,value:600,unit:"mL",hint:L("важи при следващото натискане на „Хранене“","applies the next time you press “Meal”")},
 {k:"fat",label:L("Мазнини, киселина и осмоларитет в дуоденума","Fat, acid and osmolarity in the duodenum"),min:0,max:100,step:5,value:20,unit:"%",hint:L("задействат CCK и ентерогастралния рефлекс","trigger CCK and the enterogastric reflex")}
];
const EV={meal:{l:L("Хранене","Meal"),f:()=>{M.event(S.s,S.p,"meal");S.p.ev="meal";S.em=[]}}};
const TX={
 fundus:L("фундус","fundus"),body:L("тяло","body"),antrum:L("антрум","antrum"),pyl:L("пилор","pylorus"),duo:L("дуоденум","duodenum"),
 vag:L("Вагус (ACh)","Vagus (ACh)"),symp:L("Симпатикус","Sympathetic"),cck:L("CCK, ентерогастрален рефлекс (−)","CCK, enterogastric reflex (−)"),
 scale:L("вълните: 1 s = 4 s; изпразването: 1 s = 3 min","waves: 1 s = 4 s; emptying: 1 s = 3 min"),
 ts:L("време, s","time, s"),tmin:L("време след хранене, min","time after the meal, min"),thr:L("праг за пикове","spike threshold"),
 force:L("сила, %","force, %"),ret:L("задържани, %","retained, %"),preAria:L("Състояния","Conditions"),
 pump:L("антрална помпа","antral pump"),brake:L("спирачка","brake")
};
const INFO={
 fast:L("Стомахът е празен. Бавните вълни идват от клетките на Кахал и не спират, но върхът им е под −40 mV: <b>няма пикови потенциали и няма съкращения</b>.","The stomach is empty. Slow waves come from the cells of Cajal and never stop, but their peak is below −40 mV: <b>no spike potentials and no contractions</b>."),
 sub:L("Вълните остават под −40 mV: <b>няма пикови потенциали</b>. Стомахът се изпразва бавно, само от тонуса на стената.","The waves stay below −40 mV: <b>no spike potentials</b>. The stomach empties slowly, driven only by wall tone."),
 spike:L("Когато бавната вълна мине около −40 mV, върху нея се появяват <b>пикови потенциали</b> (вход на Ca²⁺) и мускулът се съкращава. Колкото по-дълго вълната е над прага, толкова по-силно е съкращението.","When the slow wave passes about −40 mV, <b>spike potentials</b> (Ca²⁺ entry) appear on it and the muscle contracts. The longer the wave stays above threshold, the stronger the contraction."),
 tonic:L("Цялата вълна е над прага: пиковете не спират и мускулът остава в <b>тонично съкращение</b>.","The whole wave is above threshold: spikes never stop and the muscle stays in <b>tonic contraction</b>."),
 lag:L("Начална фаза: стомахът мели храната и през пилора минават само частици под ≈ 2 mm, затова изпразването още е бавно.","Lag phase: the stomach is grinding the meal and only particles below ≈ 2 mm pass the pylorus, so emptying is still slow."),
 brake:L("Дуоденалната спирачка е силна: CCK и ентерогастралният рефлекс отслабват помпата и стягат пилора.","The duodenal brake is strong: CCK and the enterogastric reflex weaken the pump and tighten the pylorus."),
 d120:L("На 120 min са задържани над 60 %: <b>забавено изпразване</b> (над горната граница на нормата).","More than 60 % is retained at 120 min: <b>delayed emptying</b> (above the upper limit of normal)."),
 d240:L("На 240 min са задържани над 10 %: <b>забавено изпразване (гастропареза)</b>.","More than 10 % is retained at 240 min: <b>delayed emptying (gastroparesis)</b>."),
 done:L("Стомахът е изпразнен. Пиковете изчезват и започва междухранителният период.","The stomach has emptied. Spikes disappear and the interdigestive period begins.")
};

// ---------- 2D схема на стомаха ----------
function draw(g,p,R,t){
  const s=S.s,d=D_(),mu=css("--muted"),lab="#7a2232";
  const sp=new Path2D("M150,50 C92,26 52,92 68,165 C86,252 205,292 300,262 C350,247 372,236 392,227 L392,201 C360,204 328,198 300,170 C268,138 232,88 188,58 Z");
  const mg=g.createRadialGradient(170,140,20,220,170,220);mg.addColorStop(0,"#fde3dc");mg.addColorStop(1,"#f2a99a");g.fillStyle=mg;g.fill(sp);
  g.save();g.clip(sp);g.strokeStyle="rgba(190,80,95,.35)";g.lineWidth=2;for(let i=0;i<9;i++){g.beginPath();g.moveTo(70+i*8,60+i*26);g.bezierCurveTo(140+i*10,40+i*30,220+i*12,90+i*22,400,150+i*12);g.stroke()}g.restore();
  const lvl=Math.min(1,s.V/1300);
  if(lvl>0.01){g.save();g.clip(sp);const y0=280-lvl*215,cg=g.createLinearGradient(0,y0,0,300);cg.addColorStop(0,"rgba(142,90,58,.88)");cg.addColorStop(1,"rgba(92,54,30,.92)");g.fillStyle=cg;
    g.beginPath();g.moveTo(40,y0);for(let x=40;x<=440;x+=20)g.lineTo(x,y0+Math.sin(x/18+t*2)*2.2);g.lineTo(440,320);g.lineTo(40,320);g.closePath();g.fill();
    g.fillStyle="rgba(255,228,220,.38)";for(let i=0;i<40;i++){const x=50+((i*73)%380),y=y0+8+((i*41)%Math.max(8,300-y0));g.beginPath();g.arc(x,y,1.6+(i%3),0,7);g.fill()}g.restore()}
  g.save();g.lineJoin="round";g.strokeStyle="#a33a4f";g.lineWidth=14;g.stroke(sp);g.strokeStyle="#d9747f";g.lineWidth=11;g.stroke(sp);g.strokeStyle="rgba(255,255,255,.35)";g.lineWidth=2;g.setLineDash([3,4]);g.stroke(sp);g.setLineDash([]);g.restore();
  // перисталтичен пръстен: дълбочината следва върховата сила
  const wph=((s.ph*GM_F[0]/GM_F[p.reg])%1+1)%1,mid=[[150,120],[190,190],[260,226],[330,222],[392,214]],gp=M.derived(s,Object.assign({},S.p,{reg:0})).Fpk/100;
  if(gp>0&&s.V>0){const u=0.25+0.75*wph,q=u*(mid.length-1),k=Math.min(mid.length-2,Math.floor(q)),a=mid[k],b=mid[k+1],x=a[0]+(b[0]-a[0])*(q-k),y=a[1]+(b[1]-a[1])*(q-k),dx=b[0]-a[0],dy=b[1]-a[1],Ln=Math.hypot(dx,dy),hw=60*(1-0.72*u)+8;
    g.save();g.clip(sp);g.strokeStyle="#9c2f45";g.lineWidth=2+8*Math.min(1,gp*1.6);g.globalAlpha=0.85;g.beginPath();g.moveTo(x-dy/Ln*hw,y+dx/Ln*hw);g.lineTo(x+dy/Ln*hw,y-dx/Ln*hw);g.stroke();g.restore()}
  // хранопровод и дуоденум
  g.lineCap="round";[["#a33a4f",18],["#d9747f",14],["rgba(255,255,255,.35)",3]].forEach(([c,w])=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(150,8);g.lineTo(152,46);g.stroke()});
  const dq=[[392,214],[430,206],[452,232],[440,270],[400,292],[340,300]];g.lineJoin="round";
  [["#b8606a",24],["#efb0a4",20],["rgba(255,255,255,.4)",4]].forEach(([c,w])=>{g.lineWidth=w;g.strokeStyle=c;g.beginPath();dq.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()});
  if(p.reg!==0)[0,1,2].forEach(i=>{const a=dq[1+i];if(Math.sin(2*Math.PI*(s.ph+i*0.5))>0.3&&s.ten>0.05){g.strokeStyle=COL.sym;g.lineWidth=5;g.beginPath();g.arc(a[0],a[1],10,0,7);g.stroke()}});
  if(s.V>0&&s.rate>0.05){if(gp>0){if(wph>0.85)Z.dots(g,dq,(wph-0.85)*4,COL.ret,3,3+Math.min(2,s.rate/3))}else Z.dots(g,dq,t*0.05,COL.ret,1,2.5)}
  Z.T(g,100,70,T_(TX.fundus),{fs:11.5,c:lab,w:700});Z.T(g,150,170,T_(TX.body),{fs:11.5,c:lab,w:700});Z.T(g,318,190,T_(TX.antrum),{fs:11.5,c:lab,w:700});Z.T(g,398,188,T_(TX.pyl),{fs:11.5,c:mu});Z.T(g,470,296,T_(TX.duo),{fs:11.5,c:mu});
  // нервен тонус и дуоденална спирачка
  const inh=1-d.brake;Z.arr(g,455,215,400,170,COL.cck,0.6+4*inh,inh>0.3?T_(TX.cck):"",{dx:74,dy:-16});
  Z.org(g,500,24,128,44,COL.ach,T_(TX.vag),f(p.ach,0)+" %",p.ach/100);Z.org(g,500,78,128,44,COL.sym,T_(TX.symp),f(p.sym,0)+" %",p.sym/100);
  Z.arr(g,500,46,240,108,COL.ach,0.5+3*p.ach/100,"+");Z.arr(g,500,100,282,150,COL.sym,0.5+3*p.sym/100,"−",{dy:14});
  Z.bar(g,500,238,128,Math.sqrt(s.gs||0)/1.5,COL.force,T_(TX.pump),f(100*Math.sqrt(s.gs||0)/Math.sqrt(0.72),0)+" %");
  Z.bar(g,500,272,128,inh,COL.cck,T_(TX.brake),f(100*inh,0)+" %");
  Z.T(g,10,322,T_(TX.scale),{fs:11,c:mu,a:"left"});
}
function stats(){
  const d=D_(),s=S.s,c=T_(GM_N[0])===GM_N[0]?",":".";
  return [[L("Бавни вълни, /min","Slow waves, /min"),String(d.f).replace(".",c)],[L("Мембранен потенциал, mV","Membrane potential, mV"),f(s.Vm,0)],[L("Връх на вълната, mV","Wave peak, mV"),f(d.Vpk,1)],
    [L("Сила на съкращението, %","Contraction force, %"),f(d.force,0)],[L("Обем в стомаха, mL","Gastric volume, mL"),f(s.V,0)],[L("Задържани, %","Retained, %"),f(100*d.Vfrac,0)],
    [L("Изпразване, mL/min","Emptying, mL/min"),f(s.rate,1)],[L("Време от храненето, min","Time since the meal, min"),s.V>0||S.em.length?f(s.tm,0):"—"]].map(x=>[T_(x[0]),x[1]]);
}
function note(){
  const d=D_(),s=S.s,a=[];
  if(s.V<=0)a.push(S.em.length>1?INFO.done:INFO.fast);
  else{
    a.push(!d.spikeOn?INFO.sub:d.Vmin>TH?INFO.tonic:INFO.spike);
    if(s.tm>=240&&d.Vfrac>0.1)a.push(INFO.d240);else if(s.tm>=120&&d.Vfrac>0.6)a.push(INFO.d120);
    else if(d.brake<0.5)a.push(INFO.brake);else if(s.tm<15&&d.spikeOn)a.push(INFO.lag);
  }
  return a.map(x=>T_(x)).join(" ");
}
const mv=(q,to)=>{const o=q.opts.slice(),x=o[q.a];o[q.a]=o[to];o[to]=x;q.opts=o;q.a=to};
const EXP=[
 {q:L("Какво определя честотата на съкращенията в стомаха?","What sets the frequency of gastric contractions?"),opts:[L("Силата на вагуса","Vagal strength"),L("Честотата на бавните вълни — около 3 в минута","The slow-wave frequency — about 3 per minute"),L("Количеството храна","The amount of food")],a:1,set:{pre:"norm"},
  expl:L("Бавните вълни идват от клетките на Кахал. Нервите и хормоните определят дали вълната ще мине прага от −40 mV, но не и ритъма. Промени ацетилхолина: честотата остава 3 в минута.","Slow waves come from the cells of Cajal. Nerves and hormones decide whether a wave crosses the −40 mV threshold, but not the rhythm. Change acetylcholine: the frequency stays at 3 per minute.")},
 {q:L("Какво става с изпразването след мазна храна?","What happens to emptying after a fatty meal?"),opts:[L("Ускорява се","It speeds up"),L("Забавя се силно","It slows markedly"),L("Не се променя","It does not change")],a:1,set:{pre:"fat"},
  expl:L("Мазнините в дуоденума освобождават CCK и задействат ентерогастралния рефлекс. Вълните остават, но помпата отслабва и пилорът се стяга. След 2 h в стомаха остават около 70 % при около 30 % за обикновена храна.","Fat in the duodenum releases CCK and triggers the enterogastric reflex. The waves persist, but the pump weakens and the pylorus tightens. After 2 h about 70 % remains in the stomach, against about 30 % for an ordinary meal.")},
 {q:L("Какъв е ефектът на силния симпатикус върху мембраната?","What does strong sympathetic drive do to the membrane?"),opts:[L("Деполяризира я и усилва съкращенията","It depolarises it and strengthens contractions"),L("Хиперполяризира я — вълните не достигат прага","It hyperpolarises it — the waves do not reach threshold"),L("Увеличава честотата на вълните","It increases the wave frequency")],a:1,set:{pre:"sym"},
  expl:L("Изходното ниво пада до около −55 mV и върхът на вълната (≈ −48 mV) остава под −40 mV. Няма пикове и няма съкращения, а пилорът се стяга: изпразването почти спира.","The baseline falls to about −55 mV and the wave peak (≈ −48 mV) stays below −40 mV. There are no spikes and no contractions, and the pylorus tightens: emptying almost stops.")},
 {q:L("Къде бавните вълни са най-чести?","Where are slow waves most frequent?"),opts:[L("В стомаха","In the stomach"),L("В дуоденума — около 12 в минута","In the duodenum — about 12 per minute"),L("В илеума","In the ileum")],a:1,set:{pre:"duo"},
  expl:L("Стомах ≈ 3, дуоденум ≈ 12, краен илеум ≈ 8–9 в минута. Градиентът по дължината на червото помага химусът да върви напред.","Stomach ≈ 3, duodenum ≈ 12, terminal ileum ≈ 8–9 per minute. The gradient along the intestine helps the chyme move onwards.")},
 {q:L("Какво става след ваготомия или атропин?","What happens after vagotomy or atropine?"),opts:[L("Стомахът се изпразва по-бързо","The stomach empties faster"),L("Стомахът се изпразва бавно (гастропареза)","The stomach empties slowly (gastroparesis)"),L("Бавните вълни спират","Slow waves stop")],a:1,set:{pre:"vag"},
  expl:L("Без ацетилхолин мембраната е по-отрицателна и вълните не минават прага. Стомахът не спира напълно, но след 4 h в него остават около 40 % при норма под 10 %. Ритъмът на бавните вълни остава: той не зависи от нервите.","Without acetylcholine the membrane is more negative and the waves do not cross threshold. The stomach does not stop completely, but after 4 h about 40 % remains, against a normal value below 10 %. The slow-wave rhythm persists: it does not depend on nerves.")},
 {q:L("Има ли бавни вълни на гладно?","Are there slow waves during fasting?"),opts:[L("Не — вълните идват само след хранене","No — waves appear only after a meal"),L("Да, но без пикове и без съкращения","Yes, but without spikes or contractions"),L("Да, с най-силни съкращения","Yes, with the strongest contractions")],a:1,set:{pre:"fast"},
  expl:L("Клетките на Кахал работят постоянно. На гладно стомахът не е разтегнат и върхът на вълната е около −44 mV, под прага. Това е фаза на покой. На всеки около 90 min я прекъсва мигриращият моторен комплекс.","The cells of Cajal work continuously. During fasting the stomach is not stretched and the wave peak is about −44 mV, below threshold. This is the quiescent phase. About every 90 min it is interrupted by the migrating motor complex.")}
];
[2,0,1,2,0,1].forEach((to,i)=>mv(EXP[i],to));
const LEG=[[COL.vm,L("мембранен потенциал с пиковете (mV)","membrane potential with spikes (mV)")],[COL.thr,L("праг за пикове ≈ −40 mV","spike threshold ≈ −40 mV")],[COL.force,L("сила на съкращението (%)","contraction force (%)")],
 [COL.ret,L("задържана храна (%)","meal retained (%)")],[COL.lim,L("горна граница на нормата (Tougas 2000)","upper limit of normal (Tougas 2000)")]];

function view(main){
  S.p=M.params0();S.s=M.init(S.p);S.em=[];
  let btns=[];
  const sync=k=>btns.forEach(b=>{const on=b.dataset.pre===k;if(b.__on!==on){b.__on=on;b.classList.toggle("primary",on);b.setAttribute("aria-pressed",on?"true":"false")}});
  mkSim(main,{key:ID,h2:L("Моторика на храносмилателния тракт","Motility of the gastrointestinal tract"),
    lead:L("От клетката на Кахал до пилорната помпа: бавни вълни, пикови потенциали и съкращение на гладкия мускул, перисталтика и изпразване на стомаха. Промени нервния тонус и състава на храната и следи записа и кривата на изпразване.","From the cell of Cajal to the pyloric pump: slow waves, spike potentials and smooth-muscle contraction, peristalsis and gastric emptying. Change the nervous tone and the composition of the meal and follow the recording and the emptying curve."),
    ch:330,cw:640,speed:4,dtmax:0.05,recdt:0.15,hmax:420,sl:SL,pre:PRE,ev:EV,exp:EXP,
    init:p=>{S.p=pf(p);S.p.ev="";S.s=M.init(S.p);S.em=[];return S.s},
    step(s,p,dt){if(!(dt>0))return;S.p=pf(p);M.step(S.s,S.p,Math.min(dt,0.05));
      const e=S.em,n=e.length;if(S.s.V>0||n){if(!n||S.s.tm-e[n-1][0]>=1){if(!(n&&e[n-1][1]===0&&S.s.V<=0))e.push([S.s.tm,100*S.s.V/S.p.meal]);if(e.length>900)e.splice(1,1)}}},
    calc:p=>{sync(p.pre);return null},stats,note,draw,
    rec:(s,p,t)=>{const d=D_();return [t,d.Vtr,d.force]},
    plots:[
     {h:190,f:(p,R,h,s,t)=>({xmin:-60,xmax:0,ymin:-70,ymax:-10,xlabel:T_(TX.ts),ylabel:"mV",series:[{x:h.map(a=>a[0]-t),y:h.map(a=>a[1]),color:COL.vm,width:1.6}],hlines:[{y:TH,color:COL.thr,label:T_(TX.thr)}]})},
     {h:190,f:(p,R,h,s,t)=>({xmin:-60,xmax:0,ymin:0,ymax:100,xlabel:T_(TX.ts),ylabel:T_(TX.force),series:[{x:h.map(a=>a[0]-t),y:h.map(a=>a[2]),color:COL.force,width:2.2}]})},
     {h:190,f:()=>{const e=S.em,last=e.length?e[e.length-1][0]:0;return {xmin:0,xmax:Math.max(240,Math.ceil(last/60)*60),ymin:0,ymax:100,xlabel:T_(TX.tmin),ylabel:T_(TX.ret),
        series:[{x:[60,120,240],y:[90,60,10],color:COL.lim,width:1.6,dash:[5,4]},{x:e.map(a=>a[0]),y:e.map(a=>a[1]),color:COL.ret,width:2.6}],marks:[{x:60,y:90,color:COL.lim},{x:120,y:60,color:COL.lim},{x:240,y:10,color:COL.lim}]}}}],
    legend:LEG.map(x=>`<span><i style="background:${x[0]}"></i>${T_(x[1])}</span>`).join("")});
  const card=main.querySelector(".card");if(!card)return;
  const q=s=>card.querySelector(s),sel=q("#zPre"),top=sel&&sel.parentNode;
  // бутони за състоянията (ползват списъка на mkSim)
  const row=document.createElement("div");row.className="btns";row.setAttribute("role","group");row.setAttribute("aria-label",T_(TX.preAria));row.style.cssText="gap:8px;margin-top:8px";
  row.innerHTML=BT.map(k=>`<button class="b" data-pre="${k}" aria-pressed="false" style="min-height:44px">${PRE[k].n}</button>`).join("");
  btns=[...row.querySelectorAll("button")];
  btns.forEach(b=>b.onclick=()=>{if(!sel)return;sel.value=b.dataset.pre;if(sel.onchange)sel.onchange()});
  if(top){sel.style.minHeight="44px";top.style.gap="8px";top.querySelectorAll("button").forEach(b=>b.style.minHeight="44px")}
  // ред: плъзгачи → състояния → статистики → схема → графики → легенда → бележки
  const grid=q("#zP0")&&q("#zP0").parentNode,zs=q(".zsl");
  [zs,top,row,q("#zS"),q(".zscroll"),q(".zhint"),grid,q(".legend"),q("#zN"),q("#zD")].forEach(e=>{if(e)card.appendChild(e)});
  if(top)top.style.marginTop="10px";
  if(sel)sync(sel.value);
  // 3D: етапите (пише ги gimot-3d.js); тук само се монтира
  if(!(window.SEC3D&&SEC3D[ID]))return;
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
 title:L("Моторика на храносмилателния тракт","Motility of the gastrointestinal tract"),
 lead:L("Гладкият мускул на тракта има собствен ритъм от клетките на Кахал. Ентералната нервна система, вегетативните нерви и хормоните решават дали този ритъм ще стане съкращение и колко бързо храната ще върви напред.","The smooth muscle of the tract has its own rhythm, set by the cells of Cajal. The enteric nervous system, the autonomic nerves and hormones decide whether that rhythm becomes contraction and how fast food moves on."),
 adv:L("Guyton & Hall, 14 изд., гл. 63–64; Boron & Boulpaep, гл. 41; Sanders et al., Annu Rev Physiol 2006; Tougas et al., Am J Gastroenterol 2000","Guyton & Hall, 14th ed., ch. 63–64; Boron & Boulpaep, ch. 41; Sanders et al., Annu Rev Physiol 2006; Tougas et al., Am J Gastroenterol 2000"),
 secs:[
  {h:L("Цел","Goal"),html:"<p>"+L("Да обясниш откъде идва ритъмът на съкращенията, защо бавната вълна сама не съкращава мускула, как перисталтичният рефлекс движи съдържимото и какво определя скоростта на изпразване на стомаха.","To explain where the rhythm of contractions comes from, why a slow wave alone does not contract the muscle, how the peristaltic reflex moves the contents and what sets the rate of gastric emptying.")+"</p>"},
  {h:L("Норма","Normal values"),html:li([
   L("Потенциал на покой на гладкия мускул: −50 до −60 mV (средно −56 mV). Бавните вълни са с амплитуда 5–15 mV.","Resting potential of the smooth muscle: −50 to −60 mV (mean −56 mV). Slow waves have an amplitude of 5–15 mV."),
   L("Честота на бавните вълни: стомах ≈ 3 в минута, дуоденум ≈ 12, краен илеум 8–9.","Slow-wave frequency: stomach ≈ 3 per minute, duodenum ≈ 12, terminal ileum 8–9."),
   L("Пикови потенциали се появяват над ≈ −40 mV, траят 10–20 ms и са 1–10 в секунда.","Spike potentials appear above ≈ −40 mV, last 10–20 ms and occur 1–10 times a second."),
   L("Стомахът поема 0,8–1,5 L почти без повишаване на налягането. Антралните вълни достигат 50–70 cmH₂O и изтласкват по няколко mL химус на вълна.","The stomach accommodates 0.8–1.5 L with almost no rise in pressure. Antral waves reach 50–70 cmH₂O and expel a few mL of chyme per wave."),
   L("Изпразване на твърда нискомаслена храна (сцинтиграфия): на 60 min остават 37–90 %, на 120 min под 60 %, на 240 min под 10 %.","Emptying of a solid low-fat meal (scintigraphy): 37–90 % remains at 60 min, less than 60 % at 120 min and less than 10 % at 240 min."),
   L("Перисталтиката в тънкото черво се движи с 0,5–2 cm/s, но химусът напредва средно с ≈ 1 cm/min и стига до илеоцекалната клапа за 3–5 h.","Peristalsis in the small intestine travels at 0.5–2 cm/s, but chyme advances at ≈ 1 cm/min on average and reaches the ileocaecal valve in 3–5 h.")])},
  {h:L("Механизъм","Mechanism"),html:li([
   L("Гладкомускулните клетки са свързани с процепни контакти и работят като синцитий. Между слоевете лежат интерстициалните клетки на Кахал: те са пейсмейкърите.","Smooth-muscle cells are joined by gap junctions and work as a syncytium. Between the layers lie the interstitial cells of Cajal: they are the pacemakers."),
   L("В клетката на Кахал Ca²⁺ от ретикулума отваря хлорния канал ANO1. Cl⁻ излиза и мембраната се деполяризира. Токът минава в мускула през процепните контакти: това е бавната вълна.","In the cell of Cajal, Ca²⁺ from the reticulum opens the chloride channel ANO1. Cl⁻ leaves and the membrane depolarises. The current passes into the muscle through gap junctions: this is the slow wave."),
   L("Бавната вълна не е акционен потенциал и сама почти не съкращава мускула (в стомаха донякъде). Когато върхът ѝ мине ≈ −40 mV, се отварят L-тип Ca²⁺ канали и върху вълната се появяват пикови потенциали.","A slow wave is not an action potential and by itself hardly contracts the muscle (somewhat in the stomach). When its peak passes ≈ −40 mV, L-type Ca²⁺ channels open and spike potentials appear on the wave."),
   L("Ca²⁺ се свързва с калмодулина. Комплексът активира киназата на леките вериги на миозина (MLCK), миозинът се фосфорилира и клетката се скъсява. Миозин-фосфатазата я отпуска.","Ca²⁺ binds calmodulin. The complex activates myosin light-chain kinase (MLCK), myosin is phosphorylated and the cell shortens. Myosin phosphatase relaxes it."),
   L("Перисталтичен рефлекс („закон на червата“): разтягането активира сетивни неврони на миентеричния плексус. Над хапката ацетилхолинът съкращава циркулярния слой, под нея NO и VIP го отпускат.","Peristaltic reflex (“law of the gut”): stretch activates sensory neurons of the myenteric plexus. Above the bolus acetylcholine contracts the circular layer; below it NO and VIP relax it."),
   L("Стомах: фундусът се отпуска при гълтане (рецептивна релаксация). Вълните тръгват от тялото и се засилват към антрума; при затворен пилор съдържимото се връща назад и се смила. През пилора минават течности и частици под ≈ 2 mm, затова изпразването на твърда храна започва с начална (lag) фаза.","Stomach: the fundus relaxes on swallowing (receptive relaxation). Waves start in the body and strengthen towards the antrum; with the pylorus closed the contents are thrown back and ground. Liquids and particles below ≈ 2 mm pass the pylorus, so emptying of solids begins with a lag phase."),
   L("Тънко черво: сегментацията разбърква химуса с ензимите, а кратките перисталтични вълни го придвижват. На гладно на всеки ≈ 90 min минава мигриращ моторен комплекс.","Small intestine: segmentation mixes the chyme with enzymes, and short peristaltic waves propel it. During fasting a migrating motor complex passes about every 90 min.")])},
  {h:L("Регулация","Regulation"),html:li([
   L("Ентералната нервна система (≈ 100 милиона неврона) работи и без връзка с мозъка. Миентеричният плексус управлява моториката, подлигавичният — секрецията и кръвотока.","The enteric nervous system (≈ 100 million neurons) works even without a connection to the brain. The myenteric plexus controls motility; the submucosal plexus controls secretion and blood flow."),
   L("Парасимпатикус (вагус, тазови нерви): ацетилхолинът действа на M₃ рецепторите, деполяризира мускула и повече от всяка вълна е над прага. Честотата на бавните вълни не се променя.","Parasympathetic (vagus, pelvic nerves): acetylcholine acts on M₃ receptors and depolarises the muscle, so more of each wave is above threshold. The slow-wave frequency does not change."),
   L("Симпатикус: норадреналинът хиперполяризира мускула, потиска ентералните неврони и стяга сфинктерите.","Sympathetic: noradrenaline hyperpolarises the muscle, inhibits the enteric neurons and tightens the sphincters."),
   L("Разтягането на стомаха и гастринът засилват антралната помпа. Мазнините, киселината и високият осмоларитет в дуоденума я спират чрез ентерогастралния рефлекс, CCK и секретина.","Gastric distension and gastrin strengthen the antral pump. Fat, acid and high osmolarity in the duodenum restrain it through the enterogastric reflex, CCK and secretin."),
   L("Мотилинът задейства мигриращия моторен комплекс на гладно. Гастроилеалният рефлекс отваря илеоцекалната клапа, а гастроколичният предизвиква масови движения в колона след хранене.","Motilin triggers the migrating motor complex during fasting. The gastroileal reflex opens the ileocaecal valve, and the gastrocolic reflex causes mass movements in the colon after a meal.")])},
  {h:L("Клиника","Clinical"),html:li([
   L("Гастропареза: забавено изпразване без механична пречка (над 60 % на 2 h или над 10 % на 4 h). Причини: диабетна автономна невропатия, ваготомия, опиоиди, антихолинергици.","Gastroparesis: delayed emptying without mechanical obstruction (more than 60 % at 2 h or more than 10 % at 4 h). Causes: diabetic autonomic neuropathy, vagotomy, opioids, anticholinergics."),
   L("След трункална ваготомия твърдата храна се задържа, но течностите могат да минат по-бързо, защото липсва рецептивната релаксация.","After truncal vagotomy solids are retained, but liquids may pass faster because receptive relaxation is lost."),
   L("Дъмпинг синдром: след резекция на стомаха или пилоропластика хиперосмоларният химус навлиза бързо в червото.","Dumping syndrome: after gastric resection or pyloroplasty hyperosmolar chyme enters the intestine rapidly."),
   L("Болест на Хиршпрунг: липсват ганглийни клетки в дисталния колон. Сегментът не се отпуска и над него червото се разширява.","Hirschsprung's disease: ganglion cells are absent from the distal colon. The segment does not relax and the bowel above it dilates."),
   L("Ахалазия: загиват инхибиторните (NO) неврони и долният езофагеален сфинктер не се отпуска при гълтане.","Achalasia: the inhibitory (NO) neurons are lost and the lower oesophageal sphincter does not relax on swallowing."),
   L("Паралитичен илеус след операция: симпатикусът и възпалението спират моториката. Еритромицинът е агонист на мотилиновия рецептор и ускорява изпразването.","Postoperative paralytic ileus: sympathetic drive and inflammation stop motility. Erythromycin is a motilin-receptor agonist and speeds emptying.")])}
 ],
 key:[
  L("Ритъмът идва от клетките на Кахал: 3 в минута в стомаха, 12 в дуоденума, 8–9 в илеума.","The rhythm comes from the cells of Cajal: 3 per minute in the stomach, 12 in the duodenum, 8–9 in the ileum."),
  L("Съкращение има само когато бавната вълна мине ≈ −40 mV и се появят пикови потенциали (вход на Ca²⁺).","Contraction occurs only when the slow wave passes ≈ −40 mV and spike potentials (Ca²⁺ entry) appear."),
  L("Ацетилхолинът и разтягането деполяризират; норадреналинът хиперполяризира. Те променят силата, не честотата.","Acetylcholine and stretch depolarise; noradrenaline hyperpolarises. They change the force, not the frequency."),
  L("Закон на червата: съкращение над хапката (ACh), отпускане под нея (NO, VIP).","Law of the gut: contraction above the bolus (ACh), relaxation below it (NO, VIP)."),
  L("Стомахът се изпразва според дуоденума: мазнини → CCK и ентерогастрален рефлекс → по-бавно изпразване.","The stomach empties to suit the duodenum: fat → CCK and enterogastric reflex → slower emptying.")]
};
const tests=[
 {q:L("Кои клетки създават бавните вълни?","Which cells generate the slow waves?"),opts:[L("Невроните на миентеричния плексус","Neurons of the myenteric plexus"),L("Интерстициалните клетки на Кахал","The interstitial cells of Cajal"),L("Ентерохромафинните клетки","Enterochromaffin cells"),L("Париеталните клетки","Parietal cells")],a:1,
  expl:L("Клетките на Кахал са пейсмейкърите. Без тях (или без канала ANO1 в тях) бавни вълни няма.","The cells of Cajal are the pacemakers. Without them (or without their ANO1 channel) there are no slow waves.")},
 {q:L("Какъв канал в клетките на Кахал започва бавната вълна?","Which channel in the cells of Cajal starts the slow wave?"),opts:[L("Бърз Na⁺ канал","Fast Na⁺ channel"),L("Ca²⁺-активиран Cl⁻ канал ANO1","Ca²⁺-activated Cl⁻ channel ANO1"),L("Никотинов рецептор","Nicotinic receptor"),L("ROMK","ROMK")],a:1,
  expl:L("Ca²⁺ от ретикулума отваря ANO1. Cl⁻ излиза и мембраната се деполяризира. При мишки без ANO1 бавни вълни няма.","Ca²⁺ from the reticulum opens ANO1. Cl⁻ leaves and the membrane depolarises. Mice lacking ANO1 have no slow waves.")},
 {q:L("Каква е честотата на бавните вълни в дуоденума?","What is the slow-wave frequency in the duodenum?"),opts:[L("≈ 3 в минута","≈ 3 per minute"),L("≈ 8 в минута","≈ 8 per minute"),L("≈ 12 в минута","≈ 12 per minute"),L("≈ 60 в минута","≈ 60 per minute")],a:2,
  expl:L("Стомах ≈ 3, дуоденум ≈ 12, краен илеум 8–9 в минута.","Stomach ≈ 3, duodenum ≈ 12, terminal ileum 8–9 per minute.")},
 {q:L("Над какъв потенциал върху бавните вълни се появяват пикови потенциали?","Above what potential do spike potentials appear on the slow waves?"),opts:[L("≈ −90 mV","≈ −90 mV"),L("≈ −70 mV","≈ −70 mV"),L("≈ −40 mV","≈ −40 mV"),L("≈ +20 mV","≈ +20 mV")],a:2,
  expl:L("Потенциалът на покой е −50 до −60 mV. Когато бавната вълна го изкачи над около −40 mV, се появяват пикови потенциали и мускулът се съкращава.","The resting potential is −50 to −60 mV. When the slow wave lifts it above about −40 mV, spike potentials appear and the muscle contracts.")},
 {q:L("Кой йон влиза главно при пиковите потенциали на чревния гладък мускул?","Which ion mainly enters during spike potentials of intestinal smooth muscle?"),opts:[L("Na⁺ през бързи канали","Na⁺ through fast channels"),L("Ca²⁺ (през бавни Ca²⁺–Na⁺ канали)","Ca²⁺ (through slow Ca²⁺–Na⁺ channels)"),L("K⁺","K⁺"),L("Cl⁻","Cl⁻")],a:1,
  expl:L("Затова пиковете траят 10–20 ms, много повече от невронните, и пряко предизвикват съкращение.","That is why the spikes last 10–20 ms, far longer than neuronal ones, and directly cause contraction.")},
 {q:L("Какво прави ацетилхолинът с мембраната на гладкия мускул в червата?","What does acetylcholine do to the membrane of intestinal smooth muscle?"),opts:[L("Хиперполяризира я","It hyperpolarises it"),L("Деполяризира я — повече пикове и по-силно съкращение","It depolarises it — more spikes and stronger contraction"),L("Спира бавните вълни","It stops the slow waves"),L("Удвоява честотата на бавните вълни","It doubles the slow-wave frequency")],a:1,
  expl:L("Ацетилхолинът и разтягането вдигат изходното ниво. Честотата на бавните вълни не се променя, но повече от всяка вълна е над прага.","Acetylcholine and stretch raise the baseline. The slow-wave frequency does not change, but more of each wave is above threshold.")},
 {q:L("Как действа NO върху гладкия мускул на червата?","How does NO act on intestinal smooth muscle?"),opts:[L("Активира разтворимата гуанилатциклаза → cGMP → отпускане","It activates soluble guanylate cyclase → cGMP → relaxation"),L("Отваря L-тип Ca²⁺ канали","It opens L-type Ca²⁺ channels"),L("Активира MLCK","It activates MLCK"),L("Свързва се с M₃ рецептора","It binds the M₃ receptor")],a:0,
  expl:L("NO преминава мембраната и активира гуанилатциклазата. cGMP понижава Ca²⁺ и активира миозин-фосфатазата: мускулът се отпуска.","NO crosses the membrane and activates guanylate cyclase. cGMP lowers Ca²⁺ and activates myosin phosphatase: the muscle relaxes.")},
 {q:L("Какво описва „законът на червата“ (перисталтичният рефлекс)?","What does the “law of the gut” (the peristaltic reflex) describe?"),opts:[L("Съкращение под хапката и отпускане над нея","Contraction below the bolus and relaxation above it"),L("Съкращение над хапката (орално) и отпускане под нея (аборално)","Contraction above the bolus (orally) and relaxation below it (aborally)"),L("Едновременно съкращение на целия сегмент","Simultaneous contraction of the whole segment"),L("Съкращение само на надлъжния слой","Contraction of the longitudinal layer only")],a:1,
  expl:L("Орално холинергичните неврони съкращават циркулярния слой, аборално NO и VIP го отпускат. Затова съдържимото се движи напред.","Orally the cholinergic neurons contract the circular layer; aborally NO and VIP relax it. That is why the contents move onwards.")},
 {q:L("Кой плексус управлява главно моториката?","Which plexus mainly controls motility?"),opts:[L("Подлигавичният (Майснер)","The submucosal (Meissner)"),L("Миентеричният (Ауербах)","The myenteric (Auerbach)"),L("Целиачният","The coeliac"),L("Сакралният","The sacral")],a:1,
  expl:L("Миентеричният плексус лежи между циркулярния и надлъжния слой. Подлигавичният управлява главно секрецията и кръвотока в лигавицата.","The myenteric plexus lies between the circular and longitudinal layers. The submucosal plexus mainly controls secretion and mucosal blood flow.")},
 {q:L("Кое забавя най-силно изпразването на стомаха?","What slows gastric emptying most?"),opts:[L("Вода","Water"),L("Въглехидрати","Carbohydrates"),L("Мазнини в дуоденума","Fat in the duodenum"),L("Разтягане на стомаха","Gastric distension")],a:2,
  expl:L("Мазнините освобождават CCK и задействат ентерогастралния рефлекс. Разтягането на стомаха, обратно, ускорява изпразването.","Fat releases CCK and triggers the enterogastric reflex. Gastric distension, by contrast, speeds emptying.")},
 {q:L("Какво е рецептивна релаксация?","What is receptive relaxation?"),opts:[L("Отпускане на пилора","Relaxation of the pylorus"),L("Отпускане на проксималния стомах при гълтане","Relaxation of the proximal stomach on swallowing"),L("Отпускане на ректума","Relaxation of the rectum"),L("Отпускане на илеоцекалната клапа","Relaxation of the ileocaecal valve")],a:1,
  expl:L("Ваго-вагален рефлекс. Стомахът поема до около 1,5 L почти без повишаване на налягането.","A vago-vagal reflex. The stomach accommodates up to about 1.5 L with almost no rise in pressure.")},
 {q:L("Кой хормон задейства мигриращия моторен комплекс на гладно?","Which hormone triggers the migrating motor complex during fasting?"),opts:[L("Гастрин","Gastrin"),L("Секретин","Secretin"),L("Мотилин","Motilin"),L("CCK","CCK")],a:2,
  expl:L("Мотилинът се отделя циклично на гладно от горната част на тънкото черво. Комплексът минава на всеки около 90 min.","Motilin is released cyclically during fasting from the upper small intestine. The complex passes about every 90 min.")},
 {q:L("Как действа симпатикусът върху моториката на червата?","How does the sympathetic system act on intestinal motility?"),opts:[L("Деполяризира и усилва перисталтиката","It depolarises and strengthens peristalsis"),L("Хиперполяризира и потиска; стяга сфинктерите","It hyperpolarises and inhibits; it tightens the sphincters"),L("Увеличава честотата на бавните вълни","It increases the slow-wave frequency"),L("Не действа","It has no effect")],a:1,
  expl:L("Норадреналинът хиперполяризира мускула и потиска ентералните неврони. Бавните вълни остават, но не достигат прага.","Noradrenaline hyperpolarises the muscle and inhibits the enteric neurons. Slow waves persist but do not reach threshold.")},
 {q:L("При сцинтиграфия с твърда нискомаслена храна на 4-ия час в стомаха са задържани 35 %. Това е:","On scintigraphy with a solid low-fat meal, 35 % is retained in the stomach at 4 hours. This is:"),opts:[L("Норма","Normal"),L("Забавено изпразване (гастропареза)","Delayed emptying (gastroparesis)"),L("Ускорено изпразване (дъмпинг)","Rapid emptying (dumping)"),L("Рецептивна релаксация","Receptive relaxation")],a:1,
  expl:L("Горната граница на нормата е 10 % на 4-ия час (60 % на 2-рия). По-голямо задържане без механична пречка означава гастропареза.","The upper limit of normal is 10 % at 4 hours (60 % at 2 hours). Greater retention without mechanical obstruction means gastroparesis.")}
];
[2,0,1,3,0,3,1,2,0,1,3,0,2,3].forEach((to,i)=>mv(tests[i],to));
const gl=[
 {t:L("Бавни вълни","Slow waves"),re:"бавн[а-я]* вълн[а-я]*",d:L("Ритмични колебания на мембранния потенциал на гладкия мускул на червата (5–15 mV). Създават се от клетките на Кахал: 3 в минута в стомаха, 12 в дуоденума, 8–9 в илеума. Сами не са акционни потенциали.","Rhythmic oscillations of the membrane potential of intestinal smooth muscle (5–15 mV). They are generated by the cells of Cajal: 3 per minute in the stomach, 12 in the duodenum, 8–9 in the ileum. They are not action potentials.")},
 {t:L("Интерстициални клетки на Кахал","Interstitial cells of Cajal"),re:"клетк[а-я]* на Кахал|Кахал|ICC",d:L("Звездовидни клетки между мускулните слоеве, свързани с процепни контакти с гладкия мускул. Те са пейсмейкърите: Ca²⁺ от ретикулума отваря хлорните канали ANO1 и започва бавната вълна.","Stellate cells between the muscle layers, coupled to the smooth muscle by gap junctions. They are the pacemakers: Ca²⁺ from the reticulum opens the ANO1 chloride channels and starts the slow wave.")},
 {t:L("Пикови потенциали","Spike potentials"),re:"пиков[а-я]* потенциал[а-я]*|пикове",d:L("Истински акционни потенциали върху бавните вълни, когато мембраната мине около −40 mV. Траят 10–20 ms и се дължат главно на вход на Ca²⁺. Колкото повече са, толкова по-силно е съкращението.","True action potentials on the slow waves, once the membrane passes about −40 mV. They last 10–20 ms and are due mainly to Ca²⁺ entry. The more there are, the stronger the contraction.")},
 {t:L("Миентеричен плексус","Myenteric plexus"),re:"миентеричн[а-я]* плексус[а-я]*|Ауербах[а-я]*",d:L("Нервна мрежа между циркулярния и надлъжния мускулен слой (плексус на Ауербах). Управлява главно моториката. Заедно с подлигавичния (Майснер) образува ентералната нервна система — около 100 милиона неврона.","Nerve network between the circular and longitudinal muscle layers (Auerbach's plexus). It mainly controls motility. Together with the submucosal (Meissner's) plexus it forms the enteric nervous system — about 100 million neurons.")},
 {t:L("Перисталтика","Peristalsis"),re:"перисталти[а-я]*",d:L("Пръстен от съкращение, който се движи по тръбата. Над съдържимото холинергичните неврони съкращават стената, под него NO и VIP я отпускат („закон на червата“). Изисква миентеричния плексус.","A ring of contraction that travels along the tube. Above the contents cholinergic neurons contract the wall; below them NO and VIP relax it (the “law of the gut”). It requires the myenteric plexus.")},
 {t:L("Сегментация","Segmentation"),re:"сегментац[а-я]*|сегментиращ[а-я]*",d:L("Смесващи съкращения в тънкото черво: съседни сегменти се свиват последователно и разбъркват химуса с ензимите. Честотата им следва бавните вълни (до 12 в минута в дуоденума).","Mixing contractions in the small intestine: neighbouring segments contract in turn and mix the chyme with enzymes. Their frequency follows the slow waves (up to 12 per minute in the duodenum).")},
 {t:L("Рецептивна релаксация","Receptive relaxation"),re:"рецептивн[а-я]* релаксаци[а-я]*",d:L("Ваго-вагален рефлекс: при гълтане фундусът и тялото на стомаха се отпускат. Стомахът поема 0,8–1,5 L почти без повишаване на налягането.","A vago-vagal reflex: on swallowing the fundus and body of the stomach relax. The stomach accommodates 0.8–1.5 L with almost no rise in pressure.")},
 {t:L("Пилорна помпа","Pyloric pump"),re:"пилорн[а-я]* помп[а-я]*|антралн[а-я]* помп[а-я]*",d:L("Силните перисталтични вълни на антрума (до 50–70 cmH₂O) изтласкват при всяка вълна по няколко mL химус през пилора. Силата им определя скоростта на изпразване.","The strong peristaltic waves of the antrum (up to 50–70 cmH₂O) expel a few mL of chyme through the pylorus with each wave. Their strength sets the rate of emptying.")},
 {t:L("Ентерогастрален рефлекс","Enterogastric reflex"),re:"ентерогастрал[а-я]* рефлекс[а-я]*",d:L("Нервен рефлекс от дуоденума към стомаха. Задейства се от разтягане, киселина (pH под 3,5–4), мазнини, продукти на белтъците и хипер- или хипоосмоларен химус. Отслабва антралните вълни и стяга пилора; CCK действа в същата посока.","A neural reflex from the duodenum to the stomach. It is triggered by distension, acid (pH below 3.5–4), fat, protein breakdown products and hyper- or hypo-osmolar chyme. It weakens the antral waves and tightens the pylorus; CCK acts in the same direction.")},
 {t:L("Мигриращ моторен комплекс","Migrating motor complex"),re:"мигриращ[а-я]* моторн[а-я]* комплекс[а-я]*|MMC",d:L("На гладно на всеки около 90 min вълна от силни съкращения минава от стомаха до илеума и „измита“ остатъците. Задейства се от мотилина. Храненето я прекъсва.","During fasting, about every 90 min a wave of strong contractions sweeps from the stomach to the ileum and clears the residue. It is triggered by motilin. Eating interrupts it.")},
 {t:L("Холецистокинин (CCK)","Cholecystokinin (CCK)"),re:"CCK|холецистокинин[а-я]*",d:L("Хормон от I-клетките на дуоденума и йеюнума, отделян при мазнини и продукти на белтъците. Забавя изпразването на стомаха, съкращава жлъчния мехур и стимулира панкреасните ензими.","Hormone from the I cells of the duodenum and jejunum, released by fat and protein breakdown products. It slows gastric emptying, contracts the gallbladder and stimulates pancreatic enzymes.")},
 {t:L("Гастропареза","Gastroparesis"),re:"гастропарез[а-я]*",d:L("Забавено изпразване на стомаха без механична пречка: над 60 % задържана храна на 2-рия час или над 10 % на 4-ия. Чести причини са диабетната невропатия и ваготомията.","Delayed gastric emptying without mechanical obstruction: more than 60 % of the meal retained at 2 hours or more than 10 % at 4 hours. Common causes are diabetic neuropathy and vagotomy.")}
];
// заглавието на раздела: i18n.js помни липсващия превод отпреди зареждането на този файл, затова тук се поправя пряко
const TT=L("Моторика на храносмилателния тракт — PhysioNova","Motility of the gastrointestinal tract — PhysioNova");
const fixTitle=()=>{if(document.title===TT&&T_(book.title)!==book.title)document.title=EN[TT]};
try{const te=document.querySelector("title");if(te&&window.MutationObserver)new MutationObserver(fixTitle).observe(te,{childList:true,characterData:true,subtree:true})}catch(e){}
if(typeof STAGES!=="undefined")delete STAGES[ID];   // един 3D прозорец: новата сцена (w3gimot) заменя стария органен изглед stgGM
zRegister(ID,{name:L("Моторика на ХТ","GI motility"),view,book,tests,exp:EXP,gl,en:EN});
fixTitle();
})();
