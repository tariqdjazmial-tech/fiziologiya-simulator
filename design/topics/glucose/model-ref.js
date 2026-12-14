// Глюкозна хомеостаза — референтен модел (spec: design/topics/glucose/spec.json).
// Време: минути. Потоци на глюкоза: mmol/min (×0,18 = g/min). Възрастен 70 kg. Чист JS, без DOM.
// Събития във view: „Хранене“ gut += meal; „Инсулин подкожно“ sc += insU; „Глюкоза венозно“ iv += meal.
// gut0/iv0/sc0/G0/K0 са само начални условия (за тестовете и пресетите).
(window.__M=window.__M||{})["glucose"]=(function(){
const hill=(x,K,n)=>{const a=Math.pow(Math.max(0,x),n);return a/(a+Math.pow(K,n))};
const M={
params0:()=>({beta:100,sens:100,meal:75,ex:0,insU:8,
 gut0:0,iv0:0,sc0:0,G0:5,K0:0.17,Gly0:70,
 Vg:14,Ib:7,tI:8,tIi:20,Gcg0:75,tGc:8,
 Vbr:0.648,Kbr:2,Vii:0.4,Kii:5,Vg4:14.27,EC4:80,Kg4:10,fex:0.45,
 GL0:0.42,GNG0:0.42,Kgly:40,Glymax:120,Vgs:9.5,Igs:30,IH:20,
 Km:8,nH:5,incM:1.5,Rinc:0.2,Rmax:0.7,Kgut:20,
 tsc:40,Fsc:0.7,MCR:1.5,GFR:0.125,Tm:2.08,Gth:10,
 Kmax:8,Ik:1.75,tK:720}),
init(p){const I0=p.Ib*p.beta/100*hill(p.G0,p.Km,p.nH)/hill(5,p.Km,p.nH);
 return {G:p.G0,I:I0,Ii:I0,Gcg:p.Gcg0,gut:p.gut0,iv:p.iv0,sc:p.sc0,scm:0,Gly:p.Gly0,K:p.K0}},
derived(s,p){
 const G=Math.max(0.5,s.G),sn=p.sens/100,ex=p.ex/100,Ii=Math.max(0,s.Ii),S=hill(G,p.Km,p.nH);
 // контрарегулация (адреналин, × базал): праг ≈3,6 mmol/L; + симпатикус при работа
 const adr=1+4/(1+Math.exp((G-3.3)/0.2))+1.5*ex;
 // черво / венозна инфузия (g/min) и инкретини (GLP-1, GIP)
 const Rg=p.Rmax*s.gut/(s.gut+p.Kgut),Rv=p.Rmax*s.iv/(s.iv+p.Kgut);
 const inc=1+p.incM*Rg/(Rg+p.Rinc);
 // β-клетка: глюкокиназа → ATP → K_ATP затваря → деполяризация → Ca²⁺ → екзоцитоза
 const katp=1-S,Vb=-70+25*S;
 const sr=p.beta/100*S/hill(5,p.Km,p.nH)*inc*(1-0.5*ex)/(1+0.3*(adr-1));
 // GLUT4 (мускул, мазнини): инсулин × чувствителност; работа — без инсулин
 const fins=Math.min(1,sn*hill(Ii,p.EC4,1.5)),glut4=fins+p.fex*ex*(1-fins);
 const Ug4=p.Vg4*glut4*G/(G+p.Kg4)/(1+0.15*(adr-1)-0.15*1.5*ex),Ubr=p.Vbr*G/(G+p.Kbr),Uii=p.Vii*G/(G+p.Kii);
 // черен дроб
 const si=sn*Ii,hI=1/(1+Math.pow(si/p.IH,2)),hI0=1/(1+Math.pow(p.Ib/p.IH,2));
 const gnR=Math.max(0,s.Gcg)/p.Gcg0,fg=(s.Gly/(s.Gly+p.Kgly))/(p.Gly0/(p.Gly0+p.Kgly));
 const GL=p.GL0*gnR*(hI/hI0)*Math.max(0,fg)*(1+0.25*(adr-1))*(1+ex);
 const dI=1/(1+Math.pow(si/3,2)),dI0=1/(1+Math.pow(p.Ib/3,2));
 const GNG=p.GNG0*Math.sqrt(gnR)*(1+4*dI)/(1+4*dI0);
 const GS=p.Vgs*hill(si,p.Igs,2)*G/(G+10)*Math.max(0,1-s.Gly/p.Glymax);
 const HGP=GL+GNG;
 // бъбрек: праг 10 mmol/L, Tm 375 mg/min, плавно „splay“
 const x=Math.max(0,G-p.Gth),ren=p.GFR*x*x/(x+p.Tm/p.GFR-p.Gth);
 // подкожен инсулин: хексамери (sc) → мономери (scm) → плазма
 const Iabs=1000*p.Fsc*s.scm/p.tsc;
 // α-клетка: потиска се от глюкозата и от инсулина в островчето
 const fG=x0=>0.7+1.6/(1+Math.pow(x0/3.6,6));
 const Gcgt=p.Gcg0*fG(G)/fG(5)*(0.45+1.1/(1+sr))*(1+ex);
 // кетотела: липолиза + кетогенеза при нисък инсулин (мастната тъкан остава чувствителна)
 const Kt=(0.05+p.Kmax/(1+Math.pow(Ii/p.Ik,3)))*Math.sqrt(gnR)*(1+0.3*(adr-1));
 return {mgdl:G*18,sr,inc,katp,Vb,glut4,Ra:Rg/0.18,Riv:Rv/0.18,Iabs,HGP,GL,GNG,GS,netL:HGP-GS,
  gngf:HGP>0?100*GNG/HGP:0,Ubr,Uii,Ug4,ren,uglu:ren*0.18*1440,adr,Gcgt,Kt}},
step(s,p,dt){const d=M.derived(s,p),r=t=>1-Math.exp(-dt/t);
 const dG=(d.Ra+d.Riv+d.HGP-d.Ubr-d.Uii-d.Ug4-d.GS-d.ren)/p.Vg;
 const It=p.Ib*d.sr+d.Iabs/p.MCR,a=s.sc*r(p.tsc),b=s.scm*r(p.tsc);
 return {G:Math.max(0.5,s.G+dG*dt),I:s.I+(It-s.I)*r(p.tI),Ii:s.Ii+(s.I-s.Ii)*r(p.tIi),
  Gcg:s.Gcg+(d.Gcgt-s.Gcg)*r(p.tGc),gut:Math.max(0,s.gut-0.18*d.Ra*dt),iv:Math.max(0,s.iv-0.18*d.Riv*dt),
  sc:s.sc-a,scm:s.scm+a-b,Gly:Math.min(p.Glymax,Math.max(0,s.Gly+0.18*(d.GS-d.GL)*dt)),
  K:s.K+(d.Kt-s.K)*r(p.tK)}}};
return M})();
