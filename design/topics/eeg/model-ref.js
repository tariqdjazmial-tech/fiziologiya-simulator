// ЕЕГ, сън, абсанс — референтен модел (spec: design/topics/eeg/spec.json).
// Време: s. Вътрешна стъпка DT = 0,004 s (250 Hz; step натрупва dt → детерминирано при всеки dt на изгледа).
// Верига: ACh/NA от РАС → Vtc (затварят K⁺ канали на изтичане) → hT (деинактивация на T-тип Ca²⁺; h∞ по Huguenard & McCormick 1992)
//   → тоничен / пачков режим → синхронизация (syn) → доминираща честота (fdom) и амплитуда (amp) на ЕЕГ.
// Абсанс: прекомерен T-ток (gT, % от нормата; етосуксимид eth го блокира) → шип–вълна 3 Hz; релаксационен осцилатор sz/rf → епизоди ≈10 s.
// Нощ: M.night(s) пуска хипнограма (90-min цикли, 8 h) с ускорение p.nsp min/s; тогава ACh/NA следват таблицата TGT, а не плъзгачите.
// Сигнали за следите: eeg (µV), eye (°), emgv (µV) + кръгови буфери bE/bO/bM (6 s при 250 Hz), индекс k (следващата позиция).
// Пристъпът: sz (0–1) с бавна умора rf; видимата част zz = (sz−0,1)/0,8. nsz брои епизодите.
// Вътрешни (не са за 3D): rf, on, acc, k, pa, ps, pp, pw, tw, nz, rs, sac, bE, bO, bM.
(window.__M=window.__M||{})["eeg"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),sg=x=>1/(1+Math.exp(-x)),DT=0.004,N=1500,TP=2*Math.PI;
// хипнограма: [край, min; стадий 0 W, 1 N1, 2 N2, 3 N3, 4 REM] — 5 цикъла по 90 min; N3 в първата третина, REM се удължава към сутринта
const HYP=[[10,0],[15,1],[30,2],[75,3],[90,2],[100,4],[103,1],[125,2],[155,3],[175,2],[190,4],[193,1],[230,2],[240,3],[260,2],[280,4],
 [282,0],[285,1],[345,2],[370,4],[372,0],[375,1],[430,2],[460,4],[480,0]];
const TGT=[[100,100],[55,60],[30,40],[10,20],[110,5]];   // [ACh, NA] в % от будност за W, N1, N2, N3, REM
const M={
params0:()=>({ach:100,na:100,att:0,gT:100,eth:0,night0:0,tn0:0,nsp:5,
 Vs:-76,dV:16,wA:0.7,hV:-81,hk:4,tauM:0.5,tauV:0.2,tauH:0.1,
 fA:10,dfB:10,fS0:1,dfS:5.5,A0:12,As:140,
 zth:1.4,zatt:0.3,Vsz:8,fsw:3,Asw:250,tSz:0.3,tOn:14,tOff:45}),
hinf:(V,p)=>1/(1+Math.exp((V-p.hV)/p.hk)),
hyp:tn=>{if(tn<0)return -1;for(const h of HYP)if(tn<h[0])return h[1];return 0},
tgt(s,p){const h=M.hyp(s.tn);return h<0?[p.ach,p.na]:TGT[h]},
gTe:p=>p.gT*(1-cl(p.eth,0,100)/100),
Z:p=>M.gTe(p)/100-p.zth-p.zatt*p.att/100,                  // склонност към абсанс (>0 → пристъпи)
zz:s=>cl((s.sz-0.1)/0.8,0,1),                              // видима част на пристъпа (под 0,1 — без шип–вълна)
Vinf(s,p){const m=cl((p.wA*s.ACh+(1-p.wA)*s.NA)/100,0,1.2);return p.Vs+p.dV*m-p.Vsz*M.zz(s)},
q(s,p){const gTe=M.gTe(p),V=s.Vtc,z=M.zz(s),
  bT=gTe/100*s.hT/M.hinf(-75,p),brst=cl((bT-0.1)/0.4,0,1),
  w=sg(V+64.5),act=cl(p.att/100+(s.ACh-s.NA)/80,0,1),
  deep=cl((-V-68.5)/5.5,0,1)*Math.min(1,gTe/50),
  synT=0.27*(1-act),synS=0.25+0.7*deep*deep,syn0=w*synT+(1-w)*synS,
  fT=p.fA+p.dfB*act,fS=p.fS0+p.dfS*cl((V+74.5)/6.5,0,1),
  fdom=(1-z)*(w*fT+(1-w)*fS)+z*p.fsw,amp=(1-z)*(p.A0+p.As*syn0)+z*p.Asw,
  atn=sg((s.ACh-s.NA-60)/8),emg=(30+0.7*cl(s.NA,0,120))*(1-atn),
  spn=Math.exp(-Math.pow((V+70.5)/1.8,2))*Math.min(1,gTe/50)*(1-z);
 const stg=z>0.5?5:s.ACh-s.NA>60?4:V>-64.5?0:V>-68.5?1:V>-72.5?2:3;
 return {gTe,bT,brst,w,act,synT,synS,syn:(1-z)*syn0+z,fT,fS,fdom,amp,atn,emg,spn,rem:atn*(1-z),stg}},
rnd(s){s.rs=(Math.imul(s.rs,1664525)+1013904223)>>>0;return s.rs/4294967296},
wave(s,p){const d=M.q(s,p),z=M.zz(s);s.tw+=DT;
 s.pa+=TP*d.fT*(1+0.04*Math.sin(0.9*s.tw))*DT;
 s.ps+=TP*d.fS*(1+0.08*Math.sin(0.37*s.tw+1))*DT;
 s.pw+=TP*p.fsw*DT;s.pp+=TP*13*DT;
 s.nz+=M.rnd(s)-0.5-0.15*s.nz;
 const ta=0.5*(p.A0+p.As*d.synT)*(0.8+0.2*Math.sin(TP*0.2*s.tw)),sa=0.5*(p.A0+p.As*d.synS);
 let v=(1-z)*(d.w*ta*Math.sin(s.pa)+(1-d.w)*sa*(Math.sin(s.ps)+0.25*Math.sin(2*s.ps+0.5))/1.1);
 const u=s.tw%5.3;if(u<1)v+=d.spn*18*Math.sin(Math.PI*u)*Math.sin(s.pp);                  // сънно вретено 13 Hz, ≈1 s
 const kc=(s.tw+2.1)%9.7;if(kc<0.6)v+=d.spn*(kc<0.2?-70*Math.sin(Math.PI*kc/0.2):45*Math.sin(Math.PI*(kc-0.2)/0.4)); // K-комплекс
 if(z>0.01){const x=(s.pw/TP)%1;v+=z*0.5*p.Asw*(x<0.08?Math.sin(Math.PI*x/0.08):x>0.15?-Math.sin(Math.PI*(x-0.15)/0.85):0)} // шип–вълна
 s.eeg=v+2*s.nz;
 const r1=M.rnd(s),r2=M.rnd(s);                                                             // очи: сакади (REM на пачки, будност с внимание)
 if(d.rem>0.3&&s.tw%4<2.2){if(r1<DT/0.3)s.sac=(r2-0.5)*30}else if(d.act>0.3&&d.rem<0.3){if(r1<DT/1.2)s.sac=(r2-0.5)*20}else s.sac*=1-DT/0.5;
 const slow=Math.exp(-Math.pow((s.Vtc+67)/1.5,2))*(1-d.rem)*12*Math.sin(TP*0.25*s.tw);       // N1: бавни търкалящи движения
 s.ey+=(s.sac-s.ey)*DT/0.02;s.eye=s.ey+slow;
 s.emgv=d.emg*0.4*(M.rnd(s)-0.5);
 s.bE[s.k]=s.eeg;s.bO[s.k]=s.eye;s.bM[s.k]=s.emgv;s.k=(s.k+1)%N},
sub(s,p){const t=M.tgt(s,p);
 s.ACh+=(t[0]-s.ACh)*DT/p.tauM;s.NA+=(t[1]-s.NA)*DT/p.tauM;
 s.Vtc+=(M.Vinf(s,p)-s.Vtc)*DT/p.tauV;
 s.hT+=(M.hinf(s.Vtc,p)-s.hT)*DT/p.tauH;
 s.sz+=(sg((M.Z(p)+0.5*s.sz-s.rf)/0.05)-s.sz)*DT/p.tSz;
 s.rf+=(s.sz*(1.5-s.rf)/p.tOn-(1-s.sz)*s.rf/p.tOff)*DT;
 if(s.sz>0.5&&!s.on){s.on=1;s.nsz++}else if(s.sz<0.3)s.on=0;
 if(s.tn>=0){s.tn+=p.nsp*DT;if(s.tn>=480)s.tn=-1}
 M.wave(s,p)},
night(s){s.tn=0;return s},                                   // събитие „Нощ“: хипнограмата тръгва от 0 min
init(p){const s={ACh:p.ach,NA:p.na,Vtc:-60,hT:0,sz:0,rf:0,nsz:0,on:0,tn:p.night0?p.tn0:-1,eeg:0,eye:0,emgv:0,
  acc:0,k:0,pa:0,ps:0,pp:0,pw:0,tw:0,nz:0,rs:12345,sac:0,ey:0,bE:new Array(N).fill(0),bO:new Array(N).fill(0),bM:new Array(N).fill(0)};
 const t=M.tgt(s,p);s.ACh=t[0];s.NA=t[1];s.Vtc=M.Vinf(s,p);s.hT=M.hinf(s.Vtc,p);s.rf=cl(M.Z(p)-0.05,0,1.5);
 for(let i=0;i<N;i++)M.wave(s,p);                            // пълни 6 s следа без да мести състоянието
 return s},
step(s,p,dt){s.acc+=dt;let n=0;while(s.acc>=DT&&n<50000){M.sub(s,p);s.acc-=DT;n++}if(n>=50000)s.acc=0;return s},
derived(s,p){const d=M.q(s,p),h=M.hyp(s.tn);
 return {gTe:d.gTe,bT:d.bT,brst:d.brst,mode:d.brst>0.5?1:0,act:d.act,syn:d.syn,fdom:d.fdom,band:d.fdom<4?0:d.fdom<8?1:d.fdom<13?2:3,
  amp:d.amp,spn:d.spn,emg:d.emg,atn:d.atn,rem:d.rem,stg:d.stg,hyp:h,cyc:s.tn<10?0:Math.min(5,Math.floor((s.tn-10)/90)+1)}}};
return M})();
