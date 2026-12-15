// Барорефлекс — референтен модел (spec: design/topics/baro/spec.json). Време: СЕКУНДИ (dt ≤ 0,1).
// Затворен контур: MAP = CVP + CO·TPR (Windkessel, τ = Ca·TPR ≈ 1,8 s); CO = HR·SV, където CVP е
// пресечната точка на кривата на венозното връщане (Pmsf − CVP)/RVR и кривата на Франк–Старлинг (G&H гл. 20).
// Барорецептори: каротиден синус (над сърцето с hCS cm → по-ниско налягане при изправяне; масажът добавя
// външно разтягане) и аортна дъга (сигмоида, отместена с +30 mmHg, G&H гл. 18); каротидните имат и
// чувствителност към скоростта (Pe − Pf). Пренастройка: P0 → Pf с τ ≈ 36 h; „lapse“ е времева лупа само за нея.
// NTS → CVLM ⊣ RVLM (симпатикус, τ 5 s) и NTS → n. ambiguus (вагус, τ 0,5 s). Ефектори: HR, съкратимост,
// TPR (артериоли), ненапрегнат венозен обем Vu (вени → Pmsf → преднатоварване).
// Изправяне: Vpool (кръв в краката) с τ 8 s. Кръвоизлив: loss % от Vb. G — усилване на рефлекса (0 = денервация:
// централните неврони остават на нормалния си тонус, отворен контур). Чист JS, без DOM. getState = state + derived (OUT).
(window.__M=window.__M||{})["baro"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),sg=x=>1/(1+Math.exp(-x)),lg=y=>Math.log(y/(100-y));
const M={
params0:()=>({tilt:0,loss:0,mass:0,G:100,atr:0,Rb:1,lapse:1,
 Vb:5000,Csys:200,Vu0:3600,kVu:15,kVd:33,RVR:1.2,Ca:1.75,TPR0:18.4,SVmax:143,Ks:5,
 HRi:100,aS:80,aV:93.3,Fmax:100,kP:14,dAo:30,wC:0.6,kd:1.5,tF:2,
 Gs:0.032,Gv:0.045,kCh:3,dCh:40,s0:15,v0:45,tS:5,tV:0.5,Vpm:500,tPool:8,hCS:20,tRes:129600,P0n:93}),
core(s,p){
 const g=p.G/100,st=Math.sin(p.tilt*Math.PI/180);
 // барорецептори
 const Pcs=s.MAP-0.77*p.hCS*st,Pe=Pcs+p.mass;
 const fCS=Math.max(0,p.Fmax*sg((Pe-s.P0)/p.kP)+p.kd*(Pe-s.Pf));
 const fAo=p.Fmax*sg((s.MAP-s.P0-p.dAo)/p.kP);
 const fb=p.wC*fCS+(1-p.wC)*fAo,fbRef=p.wC*p.Fmax*0.5+(1-p.wC)*p.Fmax*sg(-p.dAo/p.kP);
 const e=g*(fb-fbRef);
 // хеморецептори (< 80 mmHg; аферентите им са в същите нерви → × G) и ЦНС исхемична реакция (< 60 mmHg, централна)
 const chemo=100*cl((80-s.MAP)/p.dCh,0,1),isch=100*cl((60-s.MAP)/p.dCh,0,1),xl=p.kCh*(Math.min(g,1)*chemo+isch)/100;
 // продълговат мозък (сигмоидни, наситени отговори)
 const symT=100*sg(lg(p.s0)-p.Gs*e+xl),vagT=100*sg(lg(p.v0)+p.Gv*e-xl/2),cvlm=100*sg(p.Gs*e);
 // ефектори
 const S=s.sym,v=s.vag/100*(1-p.atr/100);
 const HR=cl(p.HRi+p.aS*S/100-p.aV*v,30,200);
 const contr=(0.8+1.2*S/100)/(0.8+1.2*p.s0/100);
 const ft=S<=p.s0?0.6+0.4*S/p.s0:1+1.5*(S-p.s0)/(100-p.s0);
 const TPR=p.TPR0*p.Rb*ft;
 const Vu=S<=p.s0?p.Vu0+p.kVd*(p.s0-S):p.Vu0-p.kVu*(S-p.s0);
 const Pmsf=(p.Vb*(1-p.loss/100)-s.Vpool-Vu)/p.Csys;
 // пресечна точка: венозно връщане = помпа (Франк–Старлинг)
 const k=HR*p.SVmax*contr*cl(1-0.004*(HR-70),0.55,1.1)*cl(1-0.004*(s.MAP-93),0.6,1.2)/1000;
 const COh=c=>{const x=Math.max(0,c+4);return k*x*x/(x*x+p.Ks*p.Ks)},VR=c=>Math.max(0,(Pmsf-Math.max(c,-2))/p.RVR);
 let lo=-4,hi=40;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(VR(m)>COh(m))lo=m;else hi=m}
 const CVP=(lo+hi)/2,CO=COh(CVP),SV=CO*1000/HR,PP=SV/p.Ca;
 return {Pcs,Pe,fCS,fAo,fb,symT,vagT,cvlm,HR,contr,TPR,Pmsf,CVP,CO,SV,PP,
  SBP:s.MAP+2*PP/3,DBP:s.MAP-PP/3,piezo:100*sg((Pe-s.P0)/p.kP),dPdt:(Pe-s.Pf)/p.tF,
  nts:100*fb/p.Fmax,chemo,isch,rvlm:symT,amb:vagT,MAPt:CVP+CO*TPR,tauA:p.Ca/1000*TPR*60};
},
OUT:["HR","SV","CO","TPR","CVP","Pmsf","contr","SBP","DBP","PP","Pcs","dPdt","piezo","fCS","fAo","fb","nts","cvlm","rvlm","amb","chemo","isch"],
derived(s,p){const d=M.core(s,p),o={};for(const k of M.OUT)o[k]=d[k];return o},
init(p){return {MAP:p.P0n,Pf:p.P0n,P0:p.P0n,sym:p.s0,vag:p.v0,Vpool:0}},
step(s,p,dt){const d=M.core(s,p),r=t=>1-Math.exp(-dt/t),st=Math.sin(p.tilt*Math.PI/180);
 return {MAP:s.MAP+(d.MAPt-s.MAP)*r(d.tauA),Pf:s.Pf+(d.Pe-s.Pf)*r(p.tF),
  P0:s.P0+(s.Pf-s.P0)*r(p.tRes/Math.max(1,p.lapse)),
  sym:s.sym+(d.symT-s.sym)*r(p.tS),vag:s.vag+(d.vagT-s.vag)*r(p.tV),
  Vpool:s.Vpool+(p.Vpm*st-s.Vpool)*r(p.tPool)}}};
return M})();
