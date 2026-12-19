// Хемоглобин и O2 дисоциационна крива — референтен модел (spec: design/topics/hbcurve/spec.json).
// Време: СЕКУНДИ; PO2/PCO2 mmHg; съдържание mL O2/dL; Qc L/min; VO2 mL/min. Чист JS, без DOM.
// Крива: MWC (T↔R) с L 3e8, c 0,0018, KR(P50=26,8) — параметрите са подбрани да следват Severinghaus 1979 (P50 26,8; nH ≈2,7).
// Изместване = мащаб на PO2 (виртуално PO2, Severinghaus 1979): log P50 += 0,024(T−37) + 0,40(7,40−pH) + 0,06·log(PCO2/40);
// 2,3-BPG (учебно): ×(BPG/5)^0,3 само за HbA; HbF: P50 19 при стандартни условия, без BPG-ефект.
// CO и MetHb: заети хеми (биномно по тетрамерите) държат тетрамера към R → ↓ капацитет и крива наляво (Roughton–Darling, качествено).
// Съдържание (G&H гл. 41): C = 1,34·Hb·FO2Hb + 0,003·PO2. Фик: Vv·dCv/dt = Qc·(Ca − Cv) − VO2 (Vv 3,2 L венозна кръв, τ = Vv/Qc).
// Венозна страна (G&H гл. 41, учебно линейно): avCO2 = RQ·avO2; PvCO2 = PaCO2 + 1,25·avCO2 (40→45); pHv = pH − 0,01·avCO2 (7,40→7,36).
// Haldane (учебно): ≈0,4 mL CO2 на mL O2, отдаден от Hb → ≈½ от CO2 обмена в покой (G&H фиг. 41-13).
(window.__M=window.__M||{})["hbcurve"]=(function(){
const P50s=26.8;
function KR(L,c){let lo=1e-4,hi=100;for(let i=0;i<70;i++){const m=Math.sqrt(lo*hi);mwc0(P50s/m,L,c)>0.5?lo=m:hi=m}return Math.sqrt(lo*hi)}
function mwc0(a,L,c){const A=Math.pow(1+a,3),B=Math.pow(1+c*a,3);return (a*A+L*c*a*B)/((1+a)*A+L*(1+c*a)*B)}
const BIN=(f)=>{const g=1-f;return [g*g*g*g,4*f*g*g*g,6*f*f*g*g,4*f*f*f*g,f*f*f*f]};
const M={
params0:()=>({PaO2:95,pH:7.40,T:37,BPG:5,Hb:15,
 COHb:0,MetHb:0,HbF:0,PaCO2:40,Qc:5,VO2:250,RQ:0.8,
 L:3e8,c:0.0018,kT:0.024,kpH:0.40,kCO2:0.06,kB:0.3,P50F:19,
 huf:1.34,sol:0.003,Vv:3.2,kpHv:0.01,kPv:1.25,kHald:0.4}),
// фактор на изместване (P50/26,8) за HbA и HbF при дадени pH, PCO2
F(p,pH,pco2){const e=p.kT*(p.T-37)+p.kpH*(7.40-pH)+p.kCO2*Math.log10(Math.max(1,pco2)/40);
 const f=Math.pow(10,e);return [f*Math.pow(Math.max(0.2,p.BPG/5),p.kB),f*p.P50F/P50s]},
_K:{},
Kr(p){const k=p.L+"|"+p.c;return M._K[k]||(M._K[k]=KR(p.L,p.c))},
// дял на хемите с O2 (от всички) и дял R-тетрамери при PO2 P и фактор f
bind(P,p,f){const fl=Math.min(0.999,(p.COHb+p.MetHb)/100),B=BIN(fl),a=Math.max(0,P)/(M.Kr(p)*f),L=p.L,c=p.c;
 let y=0,r=0;for(let k=0;k<5;k++){if(!B[k])continue;const n=4-k,Lk=L*Math.pow(c,k);
  const zr=Math.pow(1+a,n),zt=Lk*Math.pow(1+c*a,n),Z=zr+zt;r+=B[k]*zr/Z;
  if(n>0)y+=B[k]*(n/4)*(a*Math.pow(1+a,n-1)+Lk*c*a*Math.pow(1+c*a,n-1))/Z}
 return [y,r]},
// фракционна сатурация O2Hb (0–1) на сместа HbA/HbF; side: [pH, PCO2]
fo2(P,p,pH,pco2){const [fA,fF]=M.F(p,pH,pco2),x=p.HbF/100;
 const yA=x<1?M.bind(P,p,fA)[0]:0,yF=x>0?M.bind(P,p,fF)[0]:0;return (1-x)*yA+x*yF},
rfr(P,p,pH,pco2){const [fA,fF]=M.F(p,pH,pco2),x=p.HbF/100;return (1-x)*M.bind(P,p,fA)[1]+x*M.bind(P,p,fF)[1]},
cont(P,p,pH,pco2){return p.huf*p.Hb*M.fo2(P,p,pH,pco2)+p.sol*P},
p50(p,pH,pco2){const fl=(p.COHb+p.MetHb)/100,h=0.5*(1-fl);let lo=0.1,hi=300;
 for(let i=0;i<50;i++){const m=Math.sqrt(lo*hi);M.fo2(m,p,pH,pco2)>h?hi=m:lo=m}return Math.sqrt(lo*hi)},
nH(p,pH,pco2,P50){const fl=(p.COHb+p.MetHb)/100,u=1-fl,e=0.01;
 const lg=P=>{const y=M.fo2(P,p,pH,pco2)/u;return Math.log(y/(1-y))};
 return (lg(P50*(1+e))-lg(P50*(1-e)))/(Math.log(1+e)-Math.log(1-e))},
// венозна страна от a-v разликата
ven(p,av){const avCO2=p.RQ*Math.max(0,av);return {avCO2,PvCO2:p.PaCO2+p.kPv*avCO2,pHv:p.pH-p.kpHv*avCO2}},
pinv(C,p,pH,pco2){if(C<=0)return 0;let lo=0,hi=800;for(let i=0;i<50;i++){const m=0.5*(lo+hi);M.cont(m,p,pH,pco2)>C?hi=m:lo=m}return 0.5*(lo+hi)},
// крива за графиката/3D: SO2 % при PO2 P (side "a" или "v")
sat(P,p,s,side){if(side==="v"&&s){const v=M.ven(p,M.cont(p.PaO2,p,p.pH,p.PaCO2)-s.CvO2);return 100*M.fo2(P,p,v.pHv,v.PvCO2)}
 return 100*M.fo2(P,p,p.pH,p.PaCO2)},
Ca(p){return M.cont(p.PaO2,p,p.pH,p.PaCO2)},
derived(s,p){
 const fa=M.fo2(p.PaO2,p,p.pH,p.PaCO2),CaO2=p.huf*p.Hb*fa+p.sol*p.PaO2,CvO2=s.CvO2;
 const avO2=CaO2-CvO2,v=M.ven(p,avO2),PvO2=M.pinv(CvO2,p,v.pHv,v.PvCO2),fv=M.fo2(PvO2,p,v.pHv,v.PvCO2);
 const fl=(p.COHb+p.MetHb)/100,P50=M.p50(p,p.pH,p.PaCO2),P50v=M.p50(p,v.pHv,v.PvCO2);
 const Hald=p.kHald*p.huf*p.Hb*Math.max(0,fa-fv);
 return {PaO2:p.PaO2,SaO2:100*fa,SvO2:100*fv,PvO2,
  SpO2:Math.min(100,100*(fa+p.COHb/100)/Math.max(0.01,1-p.MetHb/100)),
  P50,P50v,nH:M.nH(p,p.pH,p.PaCO2,P50),
  CaO2,avO2,ER:100*avO2/Math.max(0.01,CaO2),cap:p.huf*p.Hb*(1-fl),dO2:p.sol*p.PaO2,
  DO2:10*p.Qc*CaO2,VO2:10*p.Qc*avO2,
  nO2a:4*fa,nO2v:4*fv,Ra:M.rfr(p.PaO2,p,p.pH,p.PaCO2),Rv:M.rfr(PvO2,p,v.pHv,v.PvCO2),
  pHv:v.pHv,PvCO2:v.PvCO2,avCO2:v.avCO2,Hald,HaldP:v.avCO2>0?100*Hald/v.avCO2:0}},
init(p){const Ca=M.Ca(p);return {CvO2:Math.max(0,Ca-p.VO2/(10*p.Qc))}},
step(s,p,dt){const n=Math.max(1,Math.ceil(dt/0.5)),h=dt/n,Ca=M.Ca(p);let Cv=s.CvO2;
 for(let i=0;i<n;i++){Cv+=h*(10*p.Qc*(Ca-Cv)-p.VO2)/(10*p.Vv)/60;Cv=Math.min(Ca,Math.max(0,Cv))}
 return {CvO2:Cv}}};
return M})();
