// Вегетативна нервна система — референтен модел (spec: design/topics/ans/spec.json).
// Време: СЕКУНДИ (медиаторите се сменят за секунди, адреналинът — за минути; dt ≤ 0,1).
// Входове: симпатиков и вагусов тонус (% от макс. честота), лекарства като рецепторни блокади
// (атропин — M, пропранолол — β, празозин — α₁), неостигмин — AChE инхибиция, адреналин венозно,
// хексаметоний — ганглиен блок (никотинов N_N → спира и двата постганглионарни пътя + медулата).
// Концентрации NE/ACh/Epi (nM, учебно приближение): освобождаване ∝ честота; изчистване с τ
// (NE — NET реуптейк; ACh — AChE, неостигминът го бави; Epi — плазмен клирънс). Заемане на рецептори
// по закон за масовото действие с Kd; изходи: пулс, зеница, бронхи, перисталтика, детрузор и др.
// Чист JS, без DOM. getState = state + derived (виж OUT).
(window.__M=window.__M||{})["ans"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const M={
params0:()=>({sym:15,vag:45,atr:0,prop:0,epiInf:0,neo:0,praz:0,hex:0,
 NEmax:100,AChmax:100,EpiAdr:45,kinf:0.6,kneo:3,kswn:1.5,
 Kb1:55,Kb2:60,Ka:45,Km:45,Sh:65,Vh:97,HR0:100,
 tNE:2,tACh:0.3,tEpi:120,tHR:3,tPup:2,tBr:4,tGi:6,tDet:4}),
core(s,p){
 const gg=1-0.95*(p.hex||0)/100,fS=(p.sym/100)*gg,fV=(p.vag/100)*gg;
 // освобождаване ∝ честота; при неостигмин равновесното ACh расте (по-бавно разграждане)
 const NEt=p.NEmax*fS,ACht=p.AChmax*fV*(1+p.kneo*(p.neo||0)/100),Epit=p.EpiAdr*fS+p.kinf*(p.epiInf||0);
 const NE=Math.max(0,s.NE),ACh=Math.max(0,s.ACh),Epi=Math.max(0,s.Epi);
 const bp=1-(p.prop||0)/100,ba=1-(p.atr||0)/100,bz=1-(p.praz||0)/100;
 // агонисти за всеки клас рецептори: NE върху α и β, адреналин върху β₂ силно
 const Ab1=NE+Epi,Ab2=0.3*NE+Epi,Aa=NE+0.5*Epi;
 const b1=Ab1/(Ab1+p.Kb1)*bp,b2=Ab2/(Ab2+p.Kb2)*bp,a1=Aa/(Aa+p.Ka)*bz,m=ACh/(ACh+p.Km)*ba;
 // SA възел: β₁→Gs→cAMP↑ (ускорява); M₂→Gi→cAMP↓ и GIRK K⁺↑ (забавя)
 const cAMP=(0.3+b1+0.3*b2)*(1-0.6*m);
 const HRt=cl(p.HR0+p.Sh*b1-p.Vh*m,35,210);
 // зеница: дилататор (α₁, симпатикус) разширява; сфинктер (M₃) свива; без тонус ≈ средна
 const pupt=cl(6.0-4.2*m+2.6*a1,1.5,9);
 // бронхи % диаметър: β₂ разширява, M₃ свива
 const brt=cl(100+40*b2-45*m,45,150);
 // перисталтика: M₃ усилва, симпатикусът потиска
 const git=cl(100*(0.3+1.4*m)*(1-0.6*fS),3,220);
 const dett=cl(0.1+0.9*m,0,1);
 const SV=70*(1+0.6*b1),CO=s.HR*SV/1000;
 const TPR=cl(1+1.3*a1-0.35*b2,0.3,3.5);
 const MAP=cl(93*Math.pow(CO/5.24,0.2)*Math.pow(TPR/1.196,0.8),40,200);
 const sal=cl(100*(0.15+1.7*m),0,220);
 // потта е симпатикова, но ХОЛИНЕРГИЧНА (мускаринова) → спира от атропин, расте при AChE инхибиция
 const sw=cl(130*fS*(1+p.kswn*(p.neo||0)/100)*ba,0,180);
 const glu=5+3*b2;
 return {NEt,ACht,Epit,HRt,pupt,brt,git,dett,
  b1:100*b1,b2:100*b2,a1:100*a1,M:100*m,cAMP,CO,SV,MAP,TPR,sal,sw,glu};
},
OUT:["b1","b2","a1","M","cAMP","CO","SV","MAP","TPR","sal","sw","glu"],
derived(s,p){const d=M.core(s,p),o={};for(const k of M.OUT)o[k]=d[k];return o},
init(p){const gg=1-0.95*(p.hex||0)/100,fS=(p.sym/100)*gg,fV=(p.vag/100)*gg;
 let s={NE:p.NEmax*fS,ACh:p.AChmax*fV*(1+p.kneo*(p.neo||0)/100),Epi:p.EpiAdr*fS+p.kinf*(p.epiInf||0),
  HR:70,pup:4,br:100,gi:100,det:0.5};
 const d=M.core(s,p);s.HR=d.HRt;s.pup=d.pupt;s.br=d.brt;s.gi=d.git;s.det=d.dett;return s},
step(s,p,dt){const d=M.core(s,p),r=t=>1-Math.exp(-dt/t),tAChE=p.tACh*(1+p.kneo*(p.neo||0)/100);
 return {NE:s.NE+(d.NEt-s.NE)*r(p.tNE),ACh:s.ACh+(d.ACht-s.ACh)*r(tAChE),Epi:s.Epi+(d.Epit-s.Epi)*r(p.tEpi),
  HR:s.HR+(d.HRt-s.HR)*r(p.tHR),pup:s.pup+(d.pupt-s.pup)*r(p.tPup),br:s.br+(d.brt-s.br)*r(p.tBr),
  gi:s.gi+(d.git-s.gi)*r(p.tGi),det:s.det+(d.dett-s.det)*r(p.tDet)}}};
return M})();
