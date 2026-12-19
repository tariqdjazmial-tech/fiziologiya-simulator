// Секреция и регулация в ГИТ: гастрин, секретин, CCK — референтен модел (spec: design/topics/gisec/spec.json).
// Време: минути. Киселина: mmol (поток в mmol/h за показване). Обеми: mL. Хормони: pmol/L; хистамин и соматостатин — × гладно.
// Събития във view: „Хранене“ Vg+=mealV, Pg+=mealP, Fg+=mealF, ceph=1; „Мисъл за храна“ ceph=1.
// m0/c0 са само начални условия: init първо уравновесява модела на гладно (600 min) при текущите параметри, после ги прилага.
(window.__M=window.__M||{})["gisec"]=(function(){
const sg=(x,x0,w)=>1/(1+Math.exp((x-x0)/w));          // 1 при x << x0
const pos=x=>x>0?x:0;
// pH на разтвор: A mmol киселина (титруема), буфер Bt mmol с pKa, обем V L → решава V·h + Bt·h/(h+Ka) = A (h в mmol/L)
const phBuf=(A,Bt,pKa,V,lo,hi)=>{if(A<=0)return hi;const Ka=Math.pow(10,3-pKa),b=V*Ka+Bt-A,h=(-b+Math.sqrt(b*b+4*V*A*Ka))/(2*V);
 return Math.min(hi,Math.max(lo,3-Math.log10(Math.max(1e-9,h))))};
const M={
params0:()=>({ppi:0,h2b:0,atr:0,gtum:0,pm:100,
 vgs:100,dsst:100,gcm:100,dB:100,mealV:500,mealP:30,mealF:25,m0:0,c0:0,
 MAO:30,Kx:13,wq:1.5,cH:160,Qnp:60,cBnp:10,Bm:0.3,kE0:0.03,bP:2,pKg:4.5,
 Gmax:58,KsG:2,kP:0.4,kV:0.2,kGRP:0.05,tG:7,
 kHis:2.4,KhG:60,tHis:3,tSst:3,pHs:3,tFus:10,tCeph:25,
 Vd:0.1,Bd:0.8,pKd:6.1,Ad0:0.2,tD:10,Bduo:1,fBile:0.2,
 Sb:1,kS:9,pHsec:4.5,tSec:4,Cb:1,kF:5,kPp:3,tCck:4,
 Bmax:30,Ky:14,y0:0.483,kCp:0.25,kAp:0.2,tB:8,Kz:0.9,tEnz:8,kc:0.2,kd:1.5}),
derived(s,p){
 const V=Math.max(0.01,s.Vg/1000);
 // стомах: pH от титруемата киселина и белтъчния буфер
 const Bt=p.bP*Math.max(0,s.Pg)+p.Bm,pH=phBuf(s.Ag,Bt,p.pKg,V,0.8,7),Hfree=1000*Math.pow(10,-pH);
 const dist=pos(s.Vg-50)/(pos(s.Vg-50)+300);
 const achM=Math.max(0,s.ach)*(1-p.atr/100);                       // мускаринов ефект (M₃, M на D клетката)
 // D клетка (антрум): pH < 3 → соматостатин; секретин и CCK я стимулират; вагусът (M) я потиска
 const aS=sg(pH,p.pHs,0.35);
 const sstT=p.dsst/100*(0.1+0.9*aS)*(1+0.08*pos(s.sec/p.Sb-1)+0.03*pos(s.cck/p.Cb-1))/(1+0.1*pos(achM-1));
 // G клетка: пептиди, разтягане, вагус (GRP — не се блокира от атропин); спирачка — соматостатин; + тумор
 const pep=s.Pg/(s.Pg+10),gdr=1+p.kP*pep+p.kV*dist+p.kGRP*pos(s.ach-1);
 const gasT=p.Gmax*p.gcm/100*gdr/(1+p.KsG*s.sst*s.sst)+p.gtum;
 // ECL клетка: гастрин (CCK₂) + ACh → хистамин; соматостатин потиска
 const eG=s.gas/(s.gas+p.KhG);
 const hisT=(0.2+p.kHis*eG+0.2*achM)/(1+0.3*(s.sst-1));
 // париетална клетка: cAMP (H₂) × Ca²⁺ (M₃, CCK₂) — потенциране
 const c=Math.max(0,s.his)*(1-p.h2b/100),q=0.5*achM+0.5*eG/0.25,x=c*(1+q)+p.wq*q,act=x*x/(x*x+p.Kx*p.Kx);
 const pumps=s.fus*(1-p.ppi/100),HCl=p.MAO*p.pm/100*pumps;          // mmol/h
 // изпразване: CCK и киселина в дуоденума го забавят (ентерогастрален рефлекс, ентерогастрони)
 const phd=phBuf(s.Ad+p.Ad0,p.Bd,p.pKd,p.Vd,1,8),aD=sg(phd,p.pHsec,0.35);
 const brake=1/(1+p.kc*pos(s.cck/p.Cb-1)+p.kd*aD),kE=p.kE0*brake;
 const Jacid=60*kE*s.Ag,Jfat=60*kE*s.Fg,Jprot=60*kE*s.Pg;          // mmol/h, g/h
 // хормони на дуоденума
 const secT=p.Sb*(1+p.kS*aD),cckT=p.Cb*(1+p.kF*Jfat/(Jfat+3)+p.kPp*Jprot/(Jprot+3));
 // панкреас: дуктус (секретин → cAMP → CFTR), потенциран от CCK и ACh; ацинус (CCK, ACh → ензими)
 const y=p.y0*(s.sec/p.Sb)*(1+p.kCp*pos(s.cck/p.Cb-1))*(1+p.kAp*pos(achM-1)),HCO3T=p.Bmax*y/(y+p.Ky);
 const z=0.1+0.5*pos(s.cck/p.Cb-1)+0.5*pos(achM-1),enzT=100*z/(z+p.Kz);
 const r=s.HCO3p/p.Bmax,cHCO3=Math.min(145,25+138*r/(r+0.15)),Qpj=1000*s.HCO3p/cHCO3;
 const Qg=p.Qnp+1000*HCl/p.cH;                                      // mL/h
 return {pH,Hfree,HCl,tide:HCl,act,pumps,Qg,GE:kE*s.Vg,brake,aS,dist,achM,gpg:s.gas*2.1,
  pHd:phd,aD,Jacid,Jfat,Qpj,cHCO3,cCl:Math.max(0,155-cHCO3),
  sstT,gasT,hisT,secT,cckT,HCO3T,enzT,kE}},
step(s,p,dt){const d=M.derived(s,p),r=t=>1-Math.exp(-dt/t);
 const achT=p.vgs/100*(1+3*s.ceph+1.5*d.dist);
 const JB=(s.HCO3p*(1+p.fBile)+p.Bduo*p.dB/100)/60;                 // mmol/min към дуоденума
 return {
  Vg:Math.max(5,s.Vg+(d.Qg/60-d.kE*s.Vg)*dt),
  Ag:s.Ag+((d.HCl-p.Qnp*p.cBnp/1000)/60-d.kE*s.Ag)*dt,
  Pg:Math.max(0,s.Pg-d.kE*s.Pg*dt),Fg:Math.max(0,s.Fg-d.kE*s.Fg*dt),
  ceph:s.ceph*(1-r(p.tCeph)),ach:s.ach+(achT-s.ach)*r(1),
  sst:s.sst+(d.sstT-s.sst)*r(p.tSst),gas:s.gas+(d.gasT-s.gas)*r(p.tG),his:s.his+(d.hisT-s.his)*r(p.tHis),
  fus:s.fus+(d.act-s.fus)*r(p.tFus),
  Ad:s.Ad+(d.Jacid/60-JB-s.Ad/p.tD)*dt,
  sec:s.sec+(d.secT-s.sec)*r(p.tSec),cck:s.cck+(d.cckT-s.cck)*r(p.tCck),
  HCO3p:s.HCO3p+(d.HCO3T-s.HCO3p)*r(p.tB),enz:s.enz+(d.enzT-s.enz)*r(p.tEnz)}},
init(p){let s={Vg:50,Ag:0.7,Pg:0,Fg:0,ceph:0,ach:p.vgs/100,sst:1,gas:20,his:1,fus:0.07,Ad:0,sec:1,cck:1,HCO3p:1,enz:10};
 for(let i=0;i<3000;i++)s=M.step(s,p,0.2);                          // 600 min на гладно
 if(p.m0){s.Vg+=p.mealV;s.Pg+=p.mealP;s.Fg+=p.mealF;s.ceph=1}
 if(p.c0)s.ceph=1;
 return s}};
return M})();
