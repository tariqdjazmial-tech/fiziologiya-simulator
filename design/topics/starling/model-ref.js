// Микроциркулация — сили на Starling, лимфа, оток. Референтен модел (spec: design/topics/starling/spec.json).
// Време: ЧАСОВЕ (h); потоците — mL/min за цялото тяло (G&H гл. 16), обемите — L. Вътрешни подстъпки ≤ 0,02 h.
// Хемодинамика: МАН → артериола (Rpre·tone) → капиляр (Rcap) → венула (Rpost) → вена (Pv); 63:20:2 дава
// Pc 30 → 10 mmHg и средно функционално Pc = 0,365·PcA + 0,635·PcV = 17,3 (G&H гл. 16).
// Капилярът е на 3 сегмента (A, M, V) с линеен спад на Pc и дял от Kf 14,75 / 30 / 55,25 % (венозният край е по-пропусклив
// и с по-голяма площ) — така Σ дял·Pc(сегмент) е точно 17,3. Jv = Kf·[(Pc − Pif) − σ(πc − πif)].
// πif от белтъка в интерстициума по Landis–Pappenheimer (π = 2,1C + 0,16C² + 0,009C³, C g/dL: 7,3 → 27,4; 3 → 8,0).
// Комплайанс (учебно по G&H фиг. 25-8): 0,35 L/mmHg при Pif < 0; 8 L/mmHg при 0…+2 (свободна течност = оток); над +2 — 1 L/mmHg.
// Лимфа: Lmax·сигмоида(Pif) — 2 mL/min при −3, ≈0 при −6, ≈20× при 0, плато Lmax = 50 (≈25×; G&H: 10–50×). Белтък: дифузия
// PS·(Cp − Cif), PS ∝ Kf·(1 + 20(1 − σ)) (учебно: големите пори) + конвекция (1 − σ)·Jv·C по сегменти (навън Cp, навътре Cif); излиза само с лимфата. Чист JS, без DOM. getState = state + derived (OUT).
(window.__M=window.__M||{})["starling"]=(function(){
const sg=x=>1/(1+Math.exp(-x)),LP=c=>2.1*c+0.16*c*c+0.009*c*c*c;
const iLP=pi=>{let lo=0,hi=15;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(LP(m)<pi)lo=m;else hi=m}return (lo+hi)/2};
const M={
params0:()=>({Pv:8,pic:28,Kf:6.67,sig:1,Lmax:50,
 MAP:93,tone:100,Rpre:63,Rcap:20,Rpost:2,fA:0.1475,fM:0.30,fV:0.5525,
 QLn:2,La:-0.911,Lb:0.657,Vn:11,Pifn:-3,piifn:8,Cneg:0.35,Cpos:8,Pst:2,Cst:1,PS0:0.0819,Kf0:6.67,kPS:20}),
pif(V,p){const V0=p.Vn-p.Pifn*p.Cneg,V1=V0+p.Pst*p.Cpos;
 return V<=V0?(V-V0)/p.Cneg:V<=V1?(V-V0)/p.Cpos:p.Pst+(V-V1)/p.Cst},
core(s,p){
 const Rpre=p.Rpre*p.tone/100,Q=Math.max(0,(p.MAP-p.Pv)/(Rpre+p.Rcap+p.Rpost));
 const PcA=p.MAP-Q*Rpre,PcV=p.Pv+Q*p.Rpost,Pcm=0.365*PcA+0.635*PcV;
 const Pif=M.pif(s.Vif,p),Cif=s.Mp/s.Vif/10,piif=LP(Cif),Cp=iLP(p.pic),dpi=p.sig*(p.pic-piif);
 const Pseg=x=>PcA+(PcV-PcA)*x;
 const JvA=p.fA*p.Kf*(Pseg(1/6)-Pif-dpi),JvM=p.fM*p.Kf*(Pseg(0.5)-Pif-dpi),JvV=p.fV*p.Kf*(Pseg(5/6)-Pif-dpi);
 const Jv=JvA+JvM+JvV,cv=j=>j>0?j*Cp:j*Cif;                                  // конвекция: навън с Cp, навътре с Cif
 const QL=p.Lmax*sg((Pif-p.La)/p.Lb);
 const Jp=p.PS0*p.Kf/p.Kf0*(1+p.kPS*(1-p.sig))*(Cp-Cif)*10+(1-p.sig)*(cv(JvA)+cv(JvM)+cv(JvV))*0.6; // g/h
 const V0=p.Vn-p.Pifn*p.Cneg;
 const sfC=Pif-p.Pifn,sfL=(QL-p.QLn)/p.Kf,sfW=p.sig*(p.piifn-piif);
 return {PcA,PcV,Pcm,Qc:100*Q,Pif,piif,Cif,Cp,NFPa:PcA-Pif-dpi,NFPm:Pcm-Pif-dpi,NFPv:PcV-Pif-dpi,
  JvA,JvM,JvV,Jv,QL,Lrel:QL/p.QLn,Jp,edema:Math.max(0,s.Vif-V0),sfC,sfL,sfW,sfT:sfC+sfL+sfW};
},
OUT:["PcA","PcV","Pcm","Qc","Pif","piif","Cif","Cp","NFPa","NFPm","NFPv","JvA","JvM","JvV","Jv","QL","Lrel","Jp","edema","sfC","sfL","sfW","sfT"],
derived(s,p){const d=M.core(s,p),o={};for(const k of M.OUT)o[k]=d[k];return o},
init(p){return {Vif:p.Vn,Mp:p.Vn*10*iLP(p.piifn)}},
step(s,p,dt){const n=Math.max(1,Math.ceil(dt/0.02)),h=dt/n;let Vif=s.Vif,Mp=s.Mp;
 for(let i=0;i<n;i++){const d=M.core({Vif,Mp},p);
  Vif=Math.min(45,Math.max(6,Vif+h*0.06*(d.Jv-d.QL)));                       // (mL/min → L/h)
  Mp=Math.max(1,Mp+h*(d.Jp-d.QL*0.06*d.Cif*10))}                                // g
 return {Vif,Mp}}};
return M})();
