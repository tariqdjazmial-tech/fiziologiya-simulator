// Надбъбречна кора: кортизол и алдостерон — референтен модел (spec: design/topics/adrenal/spec.json).
// Време: ЧАСОВЕ (денонощен ритъм; dt ≤ 0,01 h; бързите величини — експоненциална релаксация, безусловно стабилна).
// Ос: CRH (отн.) → ACTH (pg/mL) → кортизол (µg/dL) ⊣ CRH и ACTH (G&H 14, гл. 76, 78). Алдостерон (ng/dL) ← Ang II, K⁺ (G&H гл. 78, 30).
// Ang II и обемът са опростени входове (подробно: тема volreg). Масата на кората (трофика от ACTH) е ускорена: τ = 4 дни.
// init(p): при p.eq=1 уравновесява хроничното състояние (28 денонощия, без стрес и дексаметазон), после часовникът = p.h0.
// Събитие във view: „ACTH тест (синактен 250 µg)“ → s.Ax += p.synA.
(window.__M=window.__M||{})["adrenal"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const M={
params0:()=>({str:0,dex:0,kin:100,res:100,e21:100,pit:0,aden:0,conn:0,h0:23,eq:1,syn0:0,
 b:0.05,ph:6.5,sr:2,sd:7,Kh:12,cr:2.5,kS:5,Khs:40,aA:92,Kp:12,pa:60,Kpa:120,Amax:1500,
 EC:90,nE:1.5,Pmax:40,kF:0.6,dexK:30,tC:0.1,tA:0.25,tDx:1,tAx:0.5,synA:5000,
 E0:0.128,tM:96,Mlo:0.25,Mhi:2,Paut:15,Ald0:6,Ks:3,kK:0.6,conA:30,tAld:0.4,
 K0:4.2,kin0:100,nK:4,aK:0.5,VK:48,vA:0.05,tV:24,tAng:0.5,kL:0.05,kA:0.05,tO:6,tAn:12,Vd:135,KGR:10}),
base(p){return {clk:p.h0,CRH:0.05,ACTH:10,Ax:0,Dx:0,Cort:4,Ald:p.Ald0,K:p.K0,AngII:1,Vol:1,OHP:1,And:1,Mass:1}},
init(p){let s=M.base(p);
 if(p.eq){const q=Object.assign({},p,{str:0,dex:0});for(let i=0;i<28*24*50;i++)s=M.step(s,q,0.02);s.clk=p.h0}
 s.Ax=(p.syn0||0)*p.synA;return s},
circ(h,p){const dh=((h-p.ph+32)%24)-8,w=dh<0?p.sr:p.sd;return p.b+(1-p.b)*Math.exp(-(dh/w)*(dh/w))},
core(s,p){
 const hod=((s.clk%24)+24)%24,circ=M.circ(hod,p),str=p.str/100,res=cl(p.res/100,0,1),e21=cl(p.e21/100,0,1);
 const dexEq=p.dexK*Math.max(0,s.Dx),FB=Math.max(0,s.Cort)+dexEq;           // дексаметазон ≈30× глюкокортикоидна активност (G&H табл. 78-1)
 // хипоталамус (PVN): денонощен ритъм + стрес; кортизолът (и дексаметазонът) потискат CRH, стресът надвива обратната връзка
 const CRHt=p.cr*(circ/(1+(FB/p.Kh)**2)+p.kS*str/(1+(FB/p.Khs)**2));
 // кортикотрофи: CRH → POMC/ACTH, потиснати от GR; аденом (болест на Кушинг): автономен ACTH с висок праг на потискане, без ритъм
 const ACTHt=Math.min(p.Amax,p.aA*s.CRH/(1+(FB/p.Kp)**2)+p.pit*p.pa*(0.85+0.15*circ)/(1+FB/p.Kpa));
 const Aeff=Math.max(0,s.ACTH)+Math.max(0,s.Ax),x=Math.pow(Aeff/p.EC,p.nE),eA=x/(1+x);   // MC2R → cAMP → StAR (насищане)
 const st=eA*s.Mass,stero=st*res/p.E0;                                       // стероидогенен поток през StAR/CYP11A1, × норма
 const PF=p.Pmax*st*res*e21+p.aden*p.Paut;                                   // секреция на кортизол, µg/dL·h⁻¹ (CYP21 линейно)
 const Mt=cl(p.Mlo+(1-p.Mlo)*eA/p.E0,p.Mlo,p.Mhi);                           // трофика на фасцикулата/ретикуларис от ACTH
 const shunt=(1+p.kL)/(e21+p.kL);                                            // натрупване на 17-OHP при блок на CYP21
 const OHPt=stero*shunt,AndT=Math.sqrt(st/p.E0)*res*(1+p.kA*(shunt-1));
 // гломерулоза: Ang II × K⁺ (деполяризация → Ca²⁺ → CYP11B2), насищане; Кон — автономен алдостерон
 const S=Math.max(0,s.AngII)*Math.exp((s.K-p.K0)/p.kK),AldT=p.Ald0*res*e21*(1+p.Ks)*S/(S+p.Ks)+p.conn*p.conA;
 const eAld=Math.pow(Math.max(0.2,s.Ald)/p.Ald0,p.aK);                        // ENaC/ROMK/NKA в главните клетки, × норма
 const UK=p.kin0*Math.pow(Math.max(0.5,s.K)/p.K0,p.nK)*eAld;                  // бъбречна екскреция на K⁺, mmol/ден
 const VolT=cl(1+p.vA*(Math.log2(Math.max(0.2,s.Ald)/p.Ald0)-0.5*Math.log2(Math.max(5,p.kin)/p.kin0)),0.8,1.12); // „бягство“: ECF ≤ +12 %; K⁺ натриуретичен (NCC)
 const gc=0.877+0.2*FB/(FB+5),MAP=93*gc*(1+(s.Vol-1));                      // пермисивен ефект на кортизола върху съдовия тонус
 const AngT=cl(Math.exp(-(s.Vol-1)*15)*Math.pow(93/MAP,2),0.03,8);
 return {hod,circ,dexEq,FB,CRHt,ACTHt,Aeff,eA,stero,PF,Mt,OHPt,AndT,AldT,eAld,UK,VolT,MAP,AngT,
  GR:FB/(FB+p.KGR),CortN:27.59*s.Cort,secF:PF*p.Vd*24/1000,MR:s.Ald/(s.Ald+p.Ald0),ENaC:eAld}},
derived(s,p){const d=M.core(s,p),o={};for(const k of M.OUT)o[k]=d[k];return o},
OUT:["hod","circ","Aeff","eA","stero","FB","GR","CortN","secF","MR","ENaC","UK","MAP"],
step(s,p,dt){const d=M.core(s,p),r=t=>1-Math.exp(-dt/t),kF=p.kF,Fss=d.PF/kF;
 return {clk:s.clk+dt,CRH:s.CRH+(d.CRHt-s.CRH)*r(p.tC),ACTH:s.ACTH+(d.ACTHt-s.ACTH)*r(p.tA),
  Ax:s.Ax*(1-r(p.tAx)),Dx:s.Dx+(p.dex-s.Dx)*r(p.tDx),Cort:Fss+(s.Cort-Fss)*Math.exp(-kF*dt),
  Ald:s.Ald+(d.AldT-s.Ald)*r(p.tAld),K:cl(s.K+(p.kin-d.UK)/(24*p.VK)*dt,1.5,9),
  AngII:s.AngII+(d.AngT-s.AngII)*r(p.tAng),Vol:s.Vol+(d.VolT-s.Vol)*r(p.tV),
  OHP:s.OHP+(d.OHPt-s.OHP)*r(p.tO),And:s.And+(d.AndT-s.And)*r(p.tAn),Mass:s.Mass+(d.Mt-s.Mass)*r(p.tM)}}};
return M})();
