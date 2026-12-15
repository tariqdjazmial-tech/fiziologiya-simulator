// Рефлекс на разтягане (коленен) — референтен модел (spec: design/topics/reflex/spec.json).
// Време: ms. Вътрешна стъпка DT = 0,05 ms (фиксирана: step натрупва dt → детерминирано при всеки dt на изгледа).
// Път: удар → разтягане на четириглавия → Ia (вретено) → задни корени → синапс върху α-МН (+ Ia интерневрон → IPSP на антагониста)
//      → α-аксон → НМС → Ca²⁺/сила → подбедрица (махало със затихване). Закъсненията по нервите са кръгови буфери bI/bA.
// Събитие „Удар с чукчето“: M.tap(s) (нулира следенето; синаптичната депресия w остава). При p.tap0 = 1 init удря в t = 0 (за теста).
// Вътрешни (не са за 3D): k, acc, on, cI, cA, tI0, tA0, bI, bA. Махало: I·θ'' = F·r − m·g·rc·sinθ − b·θ' − kp·θ (SI вътре; θ в ° навън).
(window.__M=window.__M||{})["reflex"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),DT=0.05,N=2400,D2R=Math.PI/180,E2=Math.exp(2);
const M={
params0:()=>({hit:60,gam:50,sup:100,cv:100,blk:0,ia:100,tap0:0,
 L:0.55,vIa0:70,vA0:60,dsyn:0.7,dnmj:0.8,tauT:4,Atap:0.02,r:0.045,
 Ia0:8,Gs:4,Gd:0.4,Vr:-67,Vth:-55,wR:20,Ke:0.38,Kd:5,Kpre:0.6,Ki:0.03,kIb:0.2,Kib:0.02,
 t1:1,t2:4,kdep:4e-4,IaB:20,trec:1000,ti:3,Kahp:1,tAHP:60,          // AHP: mV/ms на единица R; τ 60 ms
 EPP0:60,SFlo:2,SFhi:4,kc:0.6,tc:25,tF:30,Fmax:1500,
 Ii:0.35,mgr:11,bd:0.9,kp:2}),
gF:p=>0.75+0.5*p.gam/100,
R:(V,p)=>cl((V-p.Vth)/p.wR,0,1),               // набиране на α-пула: прагове −55…−35 mV (среден ≈ −45) (принцип на размера)
vI:p=>p.vIa0*p.cv/100, vA:p=>p.vA0*p.cv/100,
dI:p=>p.L/M.vI(p)*1000+p.dsyn, dA:p=>p.L/M.vA(p)*1000+p.dnmj,
nmt:p=>{const b=cl(p.blk/100,0,1),need=b>=1?1e9:1/(1-b);return cl((p.SFhi-need)/(p.SFhi-p.SFlo),0,1)},
// разтягане на вретеното (mm, mm/s): удар (импулс с форма u²e^{2(1−u)}, връх при tauT) + ъгъл на коляното (рамо r)
stretch(s,p){const A=p.Atap*p.hit,u=s.tt/p.tauT,on=s.tt>=0&&s.tt<300;
 const xt=on?A*u*u*Math.exp(2*(1-u)):0,vt=on?A*E2*(2*u/p.tauT)*Math.exp(-2*u)*(1-u)*1000:0;
 return [xt-p.r*1000*s.th*D2R, vt-p.r*1000*s.om*D2R]},
Ia(s,p){const x=M.stretch(s,p);return cl(M.gF(p)*(p.Ia0+p.Gs*x[0]+p.Gd*x[1]),0,500)},
V(s,p){return Math.min(-30,p.Vr+p.Kd*(1-p.sup/100)+s.epsp-s.ahp-p.Kib*p.kIb*s.F)},   // средният Vm на пула не надхвърля −30 mV
tap(s){s.tt=0;s.pk=0;s.lat=-1;s.nb=0;s.on=0;s.IaPk=0;s.faPk=0;s.Vpk=-90;s.EPPpk=0;s.ipPk=0;s.tI0=-1e9;s.tA0=-1e9;s.cI=0;s.cA=0;return s},
init(p){const s={tt:1e6,th:0,om:0,zI:0,w:1,epsp:0,ipsp:0,ahp:0,ca:0,F:0,IaC:0,aM:0,k:0,acc:0,
  pk:0,lat:-1,nb:0,on:0,IaPk:0,faPk:0,Vpk:-90,EPPpk:0,ipPk:0,tI0:-1e9,tA0:-1e9,cI:0,cA:0,bI:new Array(N).fill(0),bA:new Array(N).fill(0)};
 for(let i=0;i<6000;i++)M.sub(s,p);              // 300 ms покой: тонус, буфери
 M.tap(s);s.tt=1e6;if(p.tap0)s.tt=0;return s},
sub(s,p){const k=s.k,Ia=M.Ia(s,p);s.bI[k]=Ia;
 const nI=Math.min(N-1,Math.round(M.dI(p)/DT)),nA=Math.min(N-1,Math.round(M.dA(p)/DT));
 s.IaC=s.bI[(k-nI+N)%N]*cl(p.ia/100,0,1);
 const tdis=2*(100/Math.max(5,p.cv)-1);                 // временна дисперсия на залпа при демиелинизация
 s.zI+=(s.IaC-s.zI)*DT/(p.t1+tdis);
 // постактивационна депресия на Ia→α синапса (фазови залпове > IaB; възстановяване τ = trec); по-слаба при загубено низходящо влияние
 s.w+=((1-s.w)/p.trec-p.kdep*(0.25+0.75*p.sup/100)*s.w*Math.max(0,s.IaC-p.IaB))*DT;
 s.epsp+=(p.Ke*(1+p.Kpre*(1-p.sup/100))*s.w*s.zI-s.epsp)*DT/p.t2;
 s.ipsp+=(p.Ki*s.zI-s.ipsp)*DT/p.ti;
 const V=M.V(s,p),R=M.R(V,p);
 s.ahp+=(p.Kahp*R-s.ahp/p.tAHP)*DT;
 s.bA[k]=R;s.aM=s.bA[(k-nA+N)%N];
 const u=s.aM*M.nmt(p);
 s.ca+=(p.kc*u*(1-s.ca)-s.ca/p.tc)*DT;
 s.F+=(p.Fmax*s.ca-s.F)*DT/p.tF;
 const th=s.th*D2R,w=s.om*D2R,h=DT/1000,tq=s.F*p.r-p.mgr*Math.sin(th)-p.bd*w-p.kp*th;
 let w2=w+tq/p.Ii*h,th2=th+w2*h;
 if(th2>90*D2R){th2=90*D2R;w2=Math.min(0,w2)}if(th2<-40*D2R){th2=-40*D2R;w2=Math.max(0,w2)}
 s.th=th2/D2R;s.om=w2/D2R;s.k=(k+1)%N;s.tt+=DT;
 // следене след удара
 if(s.tt<5000){const thrI=M.gF(p)*p.Ia0+40;
  if(Ia>thrI&&!s.cI){s.cI=1;s.tI0=s.tt}else if(Ia<thrI-10)s.cI=0;
  if(R>0.05&&!s.cA){s.cA=1;s.tA0=s.tt}else if(R<0.02)s.cA=0;
  if(u>0.05&&!s.on){s.on=1;s.nb++;if(s.lat<0)s.lat=s.tt}else if(u<0.01)s.on=0;
  s.pk=Math.max(s.pk,s.th);s.IaPk=Math.max(s.IaPk,Ia);s.faPk=Math.max(s.faPk,100*R);s.Vpk=Math.max(s.Vpk,V);s.ipPk=Math.max(s.ipPk,s.ipsp);
  s.EPPpk=Math.max(s.EPPpk,p.EPP0*(1-cl(p.blk/100,0,1))*cl(s.aM*4,0,1))}},
step(s,p,dt){s.acc+=dt;let n=0;while(s.acc>=DT&&n<60000){M.sub(s,p);s.acc-=DT;n++}if(n>=60000)s.acc=0;return s},
derived(s,p){const x=M.stretch(s,p),V=M.V(s,p),R=M.R(V,p),nm=M.nmt(p),b=cl(p.blk/100,0,1),
  dI=M.dI(p),dA=M.dA(p),fI=(s.tt-s.tI0)/dI,fA=(s.tt-s.tA0)/dA;
 return {Ia:M.Ia(s,p),xs:x[0],vs:x[1],V,fa:100*R,Vh:-65-s.ipsp,In:cl(s.zI/150,0,1),
  EPP:p.EPP0*(1-b)*cl(s.aM*4,0,1),nmt:100*nm,emg:s.aM*nm,Ib:p.kIb*s.F,T:s.F*p.r,
  vIa:M.vI(p),vA:M.vA(p),dIa:dI,dA,pIa:fI>=0&&fI<=1?fI:-1,pA:fA>=0&&fA<=1?fA:-1,
  gHz:40*p.gam/100,ham:s.tt>=0&&s.tt<3*p.tauT?1-s.tt/(3*p.tauT):0}}};
return M})();
