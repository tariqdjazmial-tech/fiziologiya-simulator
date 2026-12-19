// Зрение, слух и равновесие — референтен модел (spec: design/topics/senses/spec.json).
// Време: s. Вътрешна стъпка DT = 0,002 s; step натрупва dt → детерминирано при всеки dt на изгледа.
// Интеграция: експоненциален Ойлер (x → x∞ + (x − x∞)·e^(−DT/τ)) — стабилен и при силна светлина (cGMP τ ≪ DT).
// 1) Оптика (редуцирано око по G&H гл. 50 + Gullstrand): n' = 1,336; главна равнина H = 1,356 mm зад роговицата →
//    нужна сила Preq = 1336/(AL − H) D; око = роговица Pc + леща (Pl0 + A) + очила G (тънка леща до роговицата).
//    A (акомодация) гони целта с τA; Amax по Hofstetter (минимален) 15 − 0,25·възраст, 0…14 D.
//    Зеница pup гони учебна сигмоида от светлината (1,5–8 mm по G&H гл. 52); размазване = pup·|def| (mrad).
// 2) Фототрансдукция в пръчица (форма по Pugh & Lamb 2000; числа — порядък за бозайник):
//    J = 10^lgI·(1 − Bl) → R* (τR) → PDE* (ν, τE) → cGMP (α(Ca) от гуанилатциклаза/GCAP, β = βd + βs·PDE*)
//    → CNG (Хил n = 3, K = 20 µM) → Vm = E0/(1 + r·f) (Ec = 0) → тъмнинен ток I = −Idk·f·Vm/Vd → глутамат (сигмоида).
//    Ca²⁺ влиза през CNG и се изнася от NCKX: Ca → Cmin + (Ca0 − Cmin)·|I|/Idk с τCa.
//    Избелване: dBl/dt = xs·(J0·(1 − Bl)/Nrh − Bl/τreg); xs = ускорение (време-лупа) само за пигмента; tad = ускорено време, min.
// 3) Ухо: Greenwood 1990 (човек): място xBM (mm от основата) за fHz; движеща сила за K⁺ = EP − Vhc.
//    Полукръгъл канал: купула = високочестотен филтър на ъгловата скорост (τ ≈ 6 s); vor = −cup (бавна фаза, усилване ≈1).
// Вътрешни (не са за 3D): acc, om.
(window.__M=window.__M||{})["senses"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),DT=0.002,H=1.356,NR=1336;
const M={
params0:()=>({dist:6,AL:24,age:20,G:0,lgI:2,
 Pc:43,Pl0:16,tauA:0.3,tauP:1,btol:1,
 tR:0.08,tE:0.2,nu:200,bD:1,bS:0.004,cG0:4,Kc:20,nH:3,Ca0:400,Cmin:20,Kgc:150,mGC:2,tCa:0.1,
 Idk:35,E0:-70,Vd:-40,Vh:-45,kV:5,Nrh:1e8,tReg:400,bl0:0,xs:1,
 fHz:1000,Lc:35,EP:80,Vhc:-70,rot:0,tCup:6,f0v:90,gV:0.5}),
// --- оптика ---
Preq:p=>NR/(p.AL-H),
Amax:p=>cl(15-0.25*p.age,0,14),
Awant:p=>NR/(p.AL-H)+1/p.dist-p.Pc-p.Pl0-p.G,
pupT:p=>1.5+6.5/(1+Math.exp(p.lgI-2.5)),
// --- фототрансдукция ---
hc:(c,p)=>Math.pow(c,p.nH)/(Math.pow(c,p.nH)+Math.pow(p.Kc,p.nH)),
amax:p=>p.bD*p.cG0*(1+Math.pow(p.Ca0/p.Kgc,p.mGC)),
elec(s,p){const f=M.hc(s.cG,p)/M.hc(p.cG0,p),r=p.E0/p.Vd-1,V=p.E0/(1+r*f);return {f,V,I:-p.Idk*f*V/p.Vd}},
casc(s,p,dt){const J=Math.pow(10,p.lgI)*(1-s.Bl/100);
 let x=J*p.tR;s.Rh=x+(s.Rh-x)*Math.exp(-dt/p.tR);
 x=p.nu*s.Rh*p.tE;s.PDE=x+(s.PDE-x)*Math.exp(-dt/p.tE);
 const al=M.amax(p)/(1+Math.pow(s.Ca/p.Kgc,p.mGC)),be=p.bD+p.bS*s.PDE;x=al/be;s.cG=x+(s.cG-x)*Math.exp(-be*dt);
 const e=M.elec(s,p);x=p.Cmin+(p.Ca0-p.Cmin)*Math.abs(e.I)/p.Idk;s.Ca=x+(s.Ca-x)*Math.exp(-dt/p.tCa)},
sub(s,p){const dt=DT;
 let x=cl(M.Awant(p),0,M.Amax(p));s.A=x+(s.A-x)*Math.exp(-dt/p.tauA);
 x=M.pupT(p);s.pup=x+(s.pup-x)*Math.exp(-dt/p.tauP);
 M.casc(s,p,dt);
 const kOn=Math.pow(10,p.lgI)/p.Nrh,kOff=1/p.tReg,k=(kOn+kOff)*p.xs;x=100*kOn/(kOn+kOff);
 s.Bl=x+(s.Bl-x)*Math.exp(-k*dt);s.tad+=dt*p.xs/60;
 s.cup+=p.rot-s.om;s.om=p.rot;s.cup*=Math.exp(-dt/p.tCup)},
init(p){const kOn=Math.pow(10,p.lgI)/p.Nrh,kOff=1/p.tReg;
 const s={A:cl(M.Awant(p),0,M.Amax(p)),pup:M.pupT(p),Bl:Math.max(100*kOn/(kOn+kOff),p.bl0),tad:0,
  Rh:0,PDE:0,cG:p.cG0,Ca:p.Ca0,cup:0,om:0,acc:0};
 for(let i=0;i<5000;i++)M.casc(s,p,DT);                       // 10 s: каскадата и Ca²⁺ стигат стационар при тази светлина
 return s},
step(s,p,dt){s.acc+=dt;let n=0;while(s.acc>=DT&&n<50000){M.sub(s,p);s.acc-=DT;n++}if(n>=50000)s.acc=0;return s},
derived(s,p){const need=M.Preq(p),Am=M.Amax(p),aw=M.Awant(p),Pl=p.Pl0+s.A,Peye=p.Pc+Pl,V=1/p.dist,
  def=Peye+p.G-need-V,dz=NR/(Peye+p.G-V)-(p.AL-H),vFar=p.Pc+p.Pl0+p.G-need,vNear=vFar+Am,
  e=M.elec(s,p),glu=100*(1/(1+Math.exp(-(e.V-p.Vh)/p.kV)))*(1+Math.exp(-(p.Vd-p.Vh)/p.kV)),
  J=Math.pow(10,p.lgI)*(1-s.Bl/100),cup=s.cup;
 return {Amax:Am,Pl,Peye,Preq:need,Rx:need-p.Pc-p.Pl0,def,dz,
  blur:s.pup*Math.abs(def)*3.438,dof:2*p.btol/s.pup,
  farP:vFar>0.01?Math.min(999,1/vFar):999,nearP:vNear>0.01?Math.min(999,1/vNear):999,
  cil:Am>0.05?100*cl(aw/Am,0,1):(aw>0.1?100:0),
  Jeff:J,Icng:e.I,Vm:e.V,opn:100*M.hc(s.cG,p),glu,onB:100-glu,
  sens:100*(1-s.Bl/100)*(Math.abs(e.I)/p.Idk)*p.bD/(p.bD+p.bS*s.PDE),
  xBM:p.Lc*(1-Math.log10(p.fHz/165.4+0.88)/2.1),drvK:p.EP-p.Vhc,
  vor:-cup,fVest:cl(p.f0v+p.gV*cup,0,400)}}};
return M})();
