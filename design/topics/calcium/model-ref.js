// Калциева и фосфатна хомеостаза — референтен модел (spec: design/topics/calcium/spec.json).
// Време: ДНИ (PTH се сменя за минути → експоненциална релаксация; остеокласти — дни; затова дни, dt ≤ 0,01).
// Потоци: mmol/ден (Ca: ×40 = mg; фосфат: ×31 = mg). Възрастен 70 kg. Чист JS, без DOM.
// Масовият баланс е по ОБЩИЯ плазмен Ca (tCa); йонизираният Ca = tCa·(1 − свързан − комплекси) — зависи от pH и албумина.
// init(p): при p.eq=1 уравновесява хроничното състояние (400 дни, при pH 7,40); pH, inf0, cit0 действат остро от t=0.
// Събития във view: „Калций венозно“ s.inf += p.ivCa; „Цитрат“ s.cit += 0.12.
(window.__M=window.__M||{})["calcium"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const M={
params0:()=>({pt:100,vd:100,intake:1000,kid:100,pH:7.4,
 Pin:1200,alb:40,thz:0,loop:0,eq:1,inf0:0,cit0:0,ivCa:4.65,
 PTH0:3.5,SP:1.10,w:0.04,smin:0.03,D0:100,c25n:75,Kc25:20,CT0:5,P0:1.02,
 Vca:28,Vp:20,GFR0:0.125,TmP0:0.11,abs0:8.75,sec0:6.25,B0:12.5,kf:0.5,
 adn:0.12,unc:0.15,Ke:1,wsA:0.5,Ka:25,tP:0.003,tD:0.5,tF:2,tOC:4,tA:1,tCT:0.01,tInf:0.02,tCit:0.03}),
base(p){return {tCa:2.4,P:p.P0,PTH:p.PTH0,D:p.D0,CT:p.CT0,FGF:1,OC:1,PTHa:1,Bc:0,inf:0,cit:0}},
init(p){let s=M.base(p);
 if(p.eq){const q=Object.assign({},p,{pH:7.4});for(let i=0;i<8000;i++)s=M.step(s,q,0.05);s.Bc=0}
 s.inf=p.inf0;s.cit=p.cit0;return s},
core(s,p){
 const P=Math.max(0.1,s.P),kid=cl(p.kid/100,0.03,1.5),Pr=P/p.P0,Dr=cl(s.D/p.D0,0,4),PTHr=cl(s.PTH/p.PTH0,0,30),eP=(1+p.Ke)*PTHr/(PTHr+p.Ke),FGFr=Math.max(0,s.FGF);
 // свързване с албумин ↑ при алкалоза (≈ −0,05 mmol/L йонизиран на +0,1 pH); комплекси с цитрат, HCO₃⁻, фосфат
 const fb=cl(0.4*(p.alb/40)*(1+0.52*(p.pH-7.4)),0.05,0.7),fc=0.08+0.02*Pr+s.cit,fion=Math.max(0.05,1-fb-fc);
 const Ca=Math.max(0.2,s.tCa*fion),UF=s.tCa*(1-fb);
 // околощитовидна жлеза: CaSR → стръмна обърната сигмоида; аденом (pt>100) мести зададената точка надясно
 const SP=p.SP+(p.pt>100?p.adn*Math.log(p.pt/100):0);
 const lA=p.pt>100?Math.log(p.pt/100):0,wA=p.w*(1+p.wsA*lA),sig=c=>p.smin+(1-p.smin)/(1+Math.exp((c-SP)/wA)),sig0=p.smin+(1-p.smin)/(1+Math.exp((1.2-p.SP)/p.w));
 const occ=1/(1+Math.exp(-(Ca-SP)/wA));
 const pthT=p.PTH0*(p.pt/100)*sig(Ca)/sig0*Math.pow(Pr,0.3)/(0.6+0.4*Math.min(Dr,3));
 // калцитонин (C-клетки): расте стръмно при висок Ca²⁺; слабо потиска остеокластите
 const CTt=p.CT0*Math.pow(Ca/1.2,8),fCT=1/(1+0.01*Math.max(0,s.CT/p.CT0-1));
 // витамин D: 25(OH)D → 1α-хидроксилаза (проксимален тубул) ⊕PTH, ⊕нисък фосфат, ⊖FGF23
 const c25=p.c25n*p.vd/100,sub=(c25/(c25+p.Kc25))/(p.c25n/(p.c25n+p.Kc25));
 const hyd=Math.pow(kid,0.8)*(0.35+0.65*eP)/Math.sqrt(Pr)/(0.8+0.2*FGFr);
 const Dt=p.D0*sub*hyd;
 const FGFt=Math.pow(Pr,1.5)*Math.sqrt(Math.max(0.05,Dr))/Math.sqrt(kid);
 // черво: активен трансцелуларен (TRPV6–калбиндин–PMCA1b ∝ калцитриол) + пасивен парацелуларен
 const I=p.intake/40,trpv6=Math.min(Dr,3);
 const absCa=p.abs0*(0.7*trpv6*(I/(I+p.Ka))/(25/(25+p.Ka))+0.3*I/25),secCa=p.sec0*(0.25+0.75*Ca/1.2);
 // кост: остеокласти (бавно, RANKL ∝ PTH, калцитриол) + бърз PTH-зависим обмен (затихва за ≈1 ден); минерализация ∝ остеобласти·√(Ca·P)
 const OCt=(0.3+0.7*Math.pow(eP,1.2))*(0.8+0.2*Math.min(Dr,3));
 const res=Math.max(0,p.B0*(s.OC+p.kf*(eP-s.PTHa))*fCT);
 const CaP=Ca*P,mn=Math.min(1,Math.sqrt(CaP/(1.2*p.P0))),dep=p.B0*Math.max(0,s.OC)*mn*(1-p.unc*Math.max(0,eP-1));
 // бъбрек: филтрира се ултрафилтруемият Ca (йонизиран + комплекси); FE ↓ от PTH (дистален тубул, TRPV5), ↑ от Ca²⁺ (CaSR в дебелия асцендентен клон)
 const gfr=p.GFR0*kid,filt=gfr*1440*UF,FE0=2.5/(180*1.44);
 const reab=(1+1.2*eP)/2.2,diu=(p.thz?0.6:1)*(p.loop?2.5:1);
 const FECa=Math.min(0.6,FE0/reab*Math.pow(Ca/1.2,3)*diu/Math.sqrt(kid)),uCa=filt*FECa;
 // фосфат: праг/Tm ≈0,1 mmol/min (G&H); PTH и FGF23 махат NaPi-IIa → Tm ↓
 const Pin=p.Pin/31,absP=Pin*(0.5+0.15*Math.min(Dr,3));
 const TmP=p.TmP0*kid/(0.25+0.75*eP)/(0.8+0.2*FGFr),xP=gfr*P-TmP,uP=1440*0.5*(xP+Math.sqrt(xP*xP+2.5e-5));
 const ivR=Math.max(0,s.inf)/p.tInf;
 const net=absCa-secCa+res-dep-uCa+ivR,netP=absP+0.6*(res-dep)-uP;
 return {Ca,fion,occ,eP,pthT,CTt,c25,hyd,Dt,FGFt,OCt,trpv6,absCa,secCa,fabs:100*absCa/Math.max(0.1,I),res,dep,bal:dep-res,
  reab,FECa:100*FECa,uCa,absP,TmP,uP,CaP,gfr:gfr*1000,ivR,net,netP,tCamg:s.tCa*4.008,
  exc:Math.pow(1.2/Ca,3)}},
// за getState: само имената от spec.derived (core държи и вътрешните цели)
derived(s,p){const d=M.core(s,p),o={};for(const k of M.OUT)o[k]=d[k];return o},
OUT:["Ca","fion","occ","eP","pthT","c25","hyd","trpv6","absCa","fabs","res","dep","bal","reab","FECa","uCa","absP","TmP","uP","CaP","gfr","net","exc"],
step(s,p,dt){const d=M.core(s,p),r=t=>1-Math.exp(-dt/t),dI=Math.max(0,s.inf)*r(p.tInf);
 return {tCa:cl(s.tCa+((d.net-d.ivR)*dt+dI)/p.Vca,0.8,5),P:cl(s.P+d.netP/p.Vp*dt,0.1,6),
  PTH:s.PTH+(d.pthT-s.PTH)*r(p.tP),D:s.D+(d.Dt-s.D)*r(p.tD),CT:s.CT+(d.CTt-s.CT)*r(p.tCT),
  FGF:s.FGF+(d.FGFt-s.FGF)*r(p.tF),OC:s.OC+(d.OCt-s.OC)*r(p.tOC),PTHa:s.PTHa+(d.eP-s.PTHa)*r(p.tA),
  Bc:s.Bc+0.04*d.bal*dt,inf:s.inf-dI,cit:s.cit*(1-r(p.tCit))}}};
return M})();
