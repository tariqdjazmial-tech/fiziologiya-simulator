// Измерване на артериалното налягане по Коротков — референтен модел (spec: design/topics/bp/spec.json).
// Време: СЕКУНДИ. Процес: напомпване на маншета над систолното, после бавно изпускане (вентил p.rate mmHg/s).
// Пулсова вълна Part(t) между диастолно и систолно, с инцизура (G&H гл. 15). Под маншета артерията се
// отваря, когато Part > ефективното налягане на маншета Pceff = Pcuff·cuffK. Тонът на Коротков е удар при
// рязкото отваряне на частично притисната артерия (турбулентен поток); фази I–V. Моделът сам „чува" първия
// тон (→ измерено систолно SBPm) и изчезването им (→ измерено диастолно DBPm) и ги сравнява с истинските.
// Грешки: тесен/широк маншет (cuffK), бързо изпускане (между два удара маншетът пада много), хидростатика
// (0,77 mmHg/cm), аортна регургитация (тоновете не изчезват → фаза V при 0), аускултаторна празнина,
// предсърдно мъждене (неравни удари). Чист JS, без DOM и без звук. getState = state + derived.
(window.__M=window.__M||{})["bp"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)), fr=x=>x-Math.floor(x);
const HYD=0.77; // mmHg на cm кръвен стълб (плътност на кръвта; G&H гл. 15)
// пулсова вълна: бърз възход, връх (=систолно), инцизура, диастолно спадане; ar → бързо диастолно изтичане
const wave=(f,s,d,ar)=>{f=cl(f,0,1);let u;
 if(f<0.13)u=Math.sin(f/0.13*Math.PI/2);
 else if(f<0.36)u=1-0.18*((f-0.13)/0.23);
 else if(f<0.4)u=0.82-0.12*((f-0.36)/0.04);
 else if(f<0.46)u=0.7+0.06*Math.sin((f-0.4)/0.06*Math.PI);
 else u=0.76*Math.exp(-(f-0.46)*(ar?5.5:2.6));
 return d+(s-d)*Math.max(0,u);};
const afRR=bi=>0.68+0.64*fr(bi*0.754+0.3);   // предсърдно мъждене: неравен R–R интервал
const afAMP=bi=>0.82+0.36*fr(bi*0.517+0.11); // и различна сила (ударен обем) на ударите
const M={
 params0:()=>({rate:2.5,Strue:120,Dtrue:80,HR:70,cuffK:1,armH:0,
   gapLo:0,gapHi:0,ar:0,af:0,
   kOpen:18,pumpOff:30,pumpRate:40}),
 trueP(p){const strE=p.Strue+HYD*p.armH;const dtrE=Math.min(p.Dtrue+HYD*p.armH,strE-10);return {strE,dtrE};},
 init(p){return {Pcuff:0,tb:0,bi:0,rising:1,heard:0,SBPm:0,DBPm:0,lastAudPc:0,toneAmp:0,t:0};},
 step(s,p,dt){
  const tp=M.trueP(p),strE=tp.strE,dtrE=tp.dtrE;
  let Pcuff=s.Pcuff,rising=s.rising,tb=s.tb+dt,bi=s.bi,heard=s.heard,
      SBPm=s.SBPm,DBPm=s.DBPm,lastAudPc=s.lastAudPc,toneAmp=s.toneAmp*Math.pow(0.02,dt);
  const tgt=strE/p.cuffK+p.pumpOff;
  if(rising){Pcuff=Math.min(tgt,Pcuff+p.pumpRate*dt);if(Pcuff>=tgt-1e-6)rising=0;}
  else Pcuff=Math.max(0,Pcuff-p.rate*(1+0.002*Pcuff)*dt);
  const RR=60/p.HR*(p.af?afRR(bi):1);
  if(tb>=RR){tb-=RR;bi++;
   const Speak=strE*(p.af?afAMP(bi):1),pe=Pcuff*p.cuffK;
   const inGap=p.gapLo>0&&pe>p.gapLo&&pe<p.gapHi;
   let aud=false,amp=0;
   if(!rising&&pe<Speak&&pe>0.5&&!inGap){
    if(pe>dtrE){const r=(Speak-pe)/Math.max(10,Speak-dtrE);amp=r<0.15?0.55:r<0.4?0.45:pe>dtrE+8?1:0.35;aud=true;}
    else if(p.ar&&pe>2){amp=0.35;aud=true;}
   }
   if(!rising){
    if(aud){
     if(!heard){SBPm=Math.round(Pcuff);heard=1;}
     if(p.ar&&heard===1&&!DBPm&&pe<=dtrE+8){DBPm=Math.round(Pcuff);heard=2;}
     lastAudPc=Pcuff;toneAmp=amp;
    }else if(!p.ar&&heard===1&&!DBPm&&pe<=dtrE){DBPm=Math.round(lastAudPc);heard=2;}
   }
  }
  return {Pcuff,tb,bi,rising,heard,SBPm,DBPm,lastAudPc,toneAmp,t:s.t+dt};
 },
 derived(s,p){
  const tp=M.trueP(p),strE=tp.strE,dtrE=tp.dtrE;
  const RR=60/p.HR*(p.af?afRR(s.bi):1),Speak=strE*(p.af?afAMP(s.bi):1);
  const Part=s.rising?strE+p.pumpOff:wave(s.tb/RR,Speak,dtrE,p.ar);
  const pe=s.Pcuff*p.cuffK,Ptm=Part-pe,openFrac=cl((Part-pe)/p.kOpen,0,1);
  let korPh=0;const inGap=p.gapLo>0&&pe>p.gapLo&&pe<p.gapHi;
  if(!s.rising&&!inGap&&pe<Speak){
   if(pe>dtrE){const r=(Speak-pe)/Math.max(10,Speak-dtrE);korPh=r<0.15?1:r<0.4?2:pe>dtrE+8?3:4;}
   else korPh=(p.ar&&pe>2)?4:5;
  }
  const PP=(s.SBPm&&s.DBPm)?s.SBPm-s.DBPm:0,MAPm=(s.SBPm&&s.DBPm)?s.DBPm+PP/3:0;
  return {strE,dtrE,Pceff:pe,Part,Ptm,openFrac,korPh,
   errS:s.SBPm?s.SBPm-p.Strue:0,errD:s.DBPm?s.DBPm-p.Dtrue:0,PP,MAPm};
 }};
return M})();
