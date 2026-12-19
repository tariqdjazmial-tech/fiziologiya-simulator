// Хемодинамика — поток, налягане, съпротивление; криви на Guyton. Референтен модел (spec: design/topics/hemo/spec.json).
// Време: СЕКУНДИ; потоци L/min; налягания mmHg; обеми L. Вътрешни подстъпки ≤ 0,02 s.
// Ом: Q = ΔP/R. Поазьой: R ∝ 8ηL/(πr⁴) → артериоли Rarl = (100/ra)⁴. Вискозитет η(Hct) = 1,5 + 1,5·(Hct/42)^3,4 (×вода; учебно по G&H фиг. 14-14: 1,5 плазма, ≈3 норма, ≈10 при Hct 70).
// ОПС = TPR0·(η/η0)·(0,05 артерии + 0,62·Rarl артериоли + 0,23 капиляри + 0,10 вени) (учебно разпределение, ≈2/3 в артериолите).
// Guyton (G&H гл. 20): VR = (Psf − Pra)/RVR, плато при Pra < −2; Psf = (Vb − V0(sym))·7 (1 L напрегнат обем = 7 mmHg; V0 4 L);
// симпатикус: Psf 4 / 7 / 17 mmHg при 5 L (0 / 100 / 200 %); RVR = 1,4·(η/η0)·(2/3·Rven + 1/3·артериоли).
// Франк–Старлинг: CO = COmax·x^3,5/(x^3,5 + x50^3,5), x = Pra − Ppl; COmax = 13·contr·kH(sym) (25 L/min при макс. симпатикус).
// Състояние: Pra (C 0,1 L/mmHg — само скорост на прехода), MAP (Ca = C/25: вените 24× по-разтегливи). Чист JS, без DOM.
(window.__M=window.__M||{})["hemo"]=(function(){
const ETA=h=>1.5+1.5*Math.pow(Math.max(0,h)/42,3.4),ETA0=ETA(42);
const M={
params0:()=>({ra:100,Hct:42,Vb:5.0,contr:100,sym:100,Rven:100,Ppl:-4,
 TPR0:18.6,RVR0:1.4,V0:4.0,Cs:1/7,COm0:13,nH:3.5,x50:4*Math.pow(1.6,1/3.5),Pplat:-2,
 fArt:0.05,fArl:0.62,fCap:0.23,fVen:0.10,Aao:2.5,Aarl:40,Acap:2500,rho:1.05,
 Cra:0.1,Ca:1/7/25,VuA:0.65-93/7/25,Vcen:1.15}),
V0s(p){const s=p.sym/100;return s>=1?p.V0-(10*p.Cs)*(s-1):p.V0+(3*p.Cs)*(1-s)},  // 17 / 4 mmHg при 5 L
kH(p){const s=p.sym/100;return s>=1?1+(25/13-1)*(s-1):1-0.25*(1-s)},
Psf(p){return Math.max(0,(p.Vb-M.V0s(p))/p.Cs)},
eta(p){return ETA(p.Hct)},
Rarl(p){return Math.pow(100/p.ra,4)},
RVR(p){const e=ETA(p.Hct)/ETA0,Ra=(p.fArt+p.fArl*M.Rarl(p))/(p.fArt+p.fArl);
 return p.RVR0*e*(2/3*p.Rven/100+1/3*Ra)},
TPRm(p){const e=ETA(p.Hct)/ETA0;return p.TPR0*e*(p.fArt+p.fArl*M.Rarl(p)+p.fCap+p.fVen)},   // mmHg·min/L
COmax(p){return p.COm0*p.contr/100*M.kH(p)},
vr(P,p){return Math.max(0,(M.Psf(p)-Math.max(P,p.Pplat))/M.RVR(p))},
co(P,p){const x=P-p.Ppl;if(x<=0)return 0;const xn=Math.pow(x,p.nH);return M.COmax(p)*xn/(xn+Math.pow(p.x50,p.nH))},
derived(s,p){
 const CO=M.co(s.Pra,p),VR=M.vr(s.Pra,p),eta=ETA(p.Hct),Rarl=M.Rarl(p),TPRm=M.TPRm(p);
 const fs=p.fArt+p.fArl*Rarl+p.fCap+p.fVen,dP=s.MAP-s.Pra;
 const Parl=s.MAP-dP*p.fArt/fs,PcA=s.MAP-dP*(p.fArt+p.fArl*Rarl)/fs,PcV=PcA-dP*p.fCap/fs;
 const qs=CO*1000/60,D=2*Math.sqrt(p.Aao/Math.PI),vAo=qs/p.Aao,Re=p.rho*vAo*D/(eta*0.01);
 const Vven=Math.max(0,p.Vb-p.Vcen-(p.VuA+p.Ca*s.MAP));
 return {CO,VR,Psf:M.Psf(p),RVR:M.RVR(p),TPR:TPRm*0.06,eta,Rarl,Farl:1/Rarl,
  vAo,vArl:qs/(p.Aarl*Math.pow(p.ra/100,2))*10,vCap:qs/p.Acap*10,Re,turb:Math.min(1,Math.max(0,(Re-2000)/2000)),
  Parl,PcA,PcV,Vven,fVen:100*Vven/p.Vb,COmax:M.COmax(p)}},
init(p){return {Pra:0,MAP:93}},
step(s,p,dt){const n=Math.max(1,Math.ceil(dt/0.02)),h=dt/n,TPRm=M.TPRm(p);let Pra=s.Pra,MAP=s.MAP;
 for(let i=0;i<n;i++){const CO=M.co(Pra,p),VR=M.vr(Pra,p);
  Pra=Math.min(30,Math.max(-10,Pra+h*(VR-CO)/(60*p.Cra)));
  MAP=Math.min(300,Math.max(0,MAP+h*(CO-(MAP-Pra)/TPRm)/(60*p.Ca)))}
 return {Pra,MAP}}};
return M})();
