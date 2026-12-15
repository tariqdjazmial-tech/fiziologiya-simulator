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
 return {Vm_AIS:s.Vm,EPSP:s.Vpk-p.Vrest,IPSP:s.Vmin-p.Vrest,Vpeak:s.Vpk,
  Mg_block:100*(1-c.B),g_AMPA:c.gA,g_NMDA:c.gN,g_Cl:c.gCl,E_Cl:p.ECl,
  I_AMPA:c.iA,I_NMDA:c.iN,I_GABA:c.iG,NMDA_Ca:s.QCa,Glu_exp:s.GluInt,
  thr:s.nAP>0?1:0,Vdist:p.Vthr-s.Vpk}}
};
