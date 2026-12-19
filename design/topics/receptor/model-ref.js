// Сетивни рецептори: рецепторен потенциал и кодиране — референтен модел (spec: design/topics/receptor/spec.json).
// Време: МИЛИСЕКУНДИ (ПД ≈1 ms, Пачини τ ≈2 ms, вибрация до 400 Hz) → dt = 0,05 ms; изгледът го пуска на забавен каданс.
// Цикъл на дразнителя: per = 1000 ms; натиск от ton = 100 до ton + dur = 600 ms (стъпка с рампа 2 ms или синусоида fv Hz).
// Верига: деформация D → капсула (високочестотен филтър: x = D − k·a, τad) → механичен нискочестотен филтър τlp → xl
//  → изправяне (натиск; отпускане с тегло roff) → Piezo2 Po = e/(e + Ke) → RP = 70·g·Po/(1 + g·Po) (насищане към Erev ≈ 0 mV)
//  → първи възел на Ранвие: интегрирай-и-изстреляй, Vn → Vr + c·RP (τm 0,5 ms), праг θ0/(дял Nav), рефрактерност 1 ms,
//    динамичен праг h (+dth на ПД, τ tth) → стационарна честота f = 1/(tref + tth·ln(1 + dth/(c·RP − θ))) (G&H гл. 47, фиг. 47-3).
// Успоредно: 4-те типа рецептори при същия дразнител (ak, xk) → оценка на честотата fPC, fRA, fSA1, fSA2 (без ПД) за етапа „Кожа“.
// Чист JS, без DOM, детерминиран (експоненциални стъпки → стабилно при всяко dt ≤ 0,1 ms).
(window.__M=window.__M||{})["receptor"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
// rt: 1 Пачини (PC), 2 Майснер (RA1), 3 Меркел (SA1), 4 Руфини (SA2)
// k: адаптиращ се дял; tad, tlp: ms; roff: off-отговор; gs: относителна плътност на Piezo2; dth (mV), tth (ms): динамичен праг на аферента
const TY={1:{k:1,tad:2,tlp:0.2,roff:0.5,gs:1,dth:3,tth:20},2:{k:1,tad:50,tlp:2,roff:0.5,gs:1,dth:3,tth:20},
 3:{k:0.6,tad:200,tlp:5,roff:0,gs:1,dth:6,tth:30},4:{k:0.3,tad:1000,tlp:8,roff:0,gs:0.5,dth:6,tth:30}};
const M={
TY,
params0:()=>({S:20,rt:3,fv:0,lido:0,myel:100,
 pz:100,ton:100,dur:500,per:1000,ramp:2,
 Ke:0.5,g:4,Erp:70,tRP:0.3,c:0.8,Vr:-70,th0:15,tm:0.5,tref:1,tfr:50,tenv:10,
 Nf:20,smin:0.5,smax:2.6,cv0:50,L:1}),
init(p){return {tm:0,a:0,xl:0,RP:0,env:0,Vn:p.Vr,h:0,ref:0,fr:0,nT:0,nOn:0,nOff:0,cyc:0,ak:[0,0,0,0],xk:[0,0,0,0]}},
ty(p){return TY[cl(Math.round(p.rt),1,4)]},
// дразнител (0–1) в момента t (ms)
stimAt(p,t){const u=t%p.per-p.ton;if(u<0||u>=p.dur)return 0;const A=cl(p.S,0,100)/100;
 return p.fv>0?A*0.5*(1-Math.cos(2*Math.PI*p.fv*u/1000)):A*Math.min(1,u/p.ramp)},
rect(T,x){return Math.max(0,x)+T.roff*Math.max(0,-x)},
po(p,e){return cl(p.pz,0,100)/100*e/(e+p.Ke)},
rpOf(p,Po,gs){const G=p.g*gs*Po;return p.Erp*G/(1+G)},
thr(p){return p.th0/Math.max(1-cl(p.lido,0,100)/100,0.01)},
// стационарна честота (Hz) при надпрагова деполяризация на възела u = Vd − θ (mV)
rate(p,T,u){return u>0?Math.min(500,1000/(p.tref+T.tth*Math.log(1+T.dth/u))):0},
derived(s,p){const T=M.ty(p),D=M.stimAt(p,s.tm),e=M.rect(T,s.xl),Po=M.po(p,e),th=M.thr(p),ph=s.tm%p.per;
 const m=cl(p.myel,0,100)/100,cond=cl((p.myel-20)/50,0,1),fmaxC=p.myel>=20?600*Math.pow((p.myel-20)/80,1.5):0,cv=p.cv0*(0.1+0.9*m);
 // популация: Nf влакна от същия тип с прагове θ·(smin…smax) (лог-равномерно); активно е влакно, чийто праг е под обвивката env
 // на деполяризацията на възела; честота по rate(), ≤ fv при вибрация, ≤ fmaxC; към ЦНС стигат cond·Nf влакна
 const fcap=Math.min(p.fv>0?p.fv:500,fmaxC);let n=0,pop=0;
 for(let i=0;i<p.Nf;i++){const thi=th*p.smin*Math.pow(p.smax/p.smin,i/(p.Nf-1));if(s.env>=thi){n++;pop+=Math.min(M.rate(p,T,s.env-thi),fcap)}}
 const fk=[1,2,3,4].map(k=>{const Tk=TY[k];return M.rate(p,Tk,p.c*M.rpOf(p,M.po(p,M.rect(Tk,s.xk[k-1])),Tk.gs)-th)});
 const fC=Math.min(s.fr,fmaxC);
 return {stim:100*D,on:ph>=p.ton&&ph<p.ton+p.dur?1:0,def:100*s.xl,Po,Vt:p.Vr+s.RP,Vth:Math.min(p.Vr+th,30),
  follow:p.fv>0?fC/p.fv:0,fC,nf:Math.round(n*cond),pop:pop*cond,cv,lat:p.L/cv*1000,ctx:100*(1-Math.exp(-pop*cond/1500)),
  fPC:fk[0],fRA:fk[1],fSA1:fk[2],fSA2:fk[3]}},
step(s,p,dt){const T=M.ty(p),r=t=>1-Math.exp(-dt/t),th=M.thr(p),D=M.stimAt(p,s.tm);
 const tm=s.tm+dt,cyc=Math.floor(tm/p.per),newc=cyc!==s.cyc;
 const a=s.a+(D-s.a)*r(T.tad),xl=s.xl+(D-T.k*s.a-s.xl)*r(T.tlp),e=M.rect(T,xl);
 const ak=s.ak.map((v,i)=>v+(D-v)*r(TY[i+1].tad)),xk=s.xk.map((v,i)=>v+(D-TY[i+1].k*s.ak[i]-v)*r(TY[i+1].tlp));
 const RP=s.RP+(M.rpOf(p,M.po(p,e),T.gs)-s.RP)*r(p.tRP),env=Math.max(p.c*RP,s.env*(1-r(p.tenv)));
 let Vn=s.Vn+(p.Vr+p.c*RP-s.Vn)*r(p.tm),h=s.h*(1-r(T.tth)),ref=Math.max(0,s.ref-dt),fr=s.fr*(1-r(p.tfr)),nT=s.nT,nOn=newc?0:s.nOn,nOff=newc?0:s.nOff;
 if(ref<=0&&Vn-p.Vr>=th+h){nT++;h+=T.dth;ref=p.tref;Vn=p.Vr-5;fr+=1000/p.tfr;const ph=tm%p.per;
  if(ph>=p.ton&&ph<p.ton+p.dur)nOn++;else if(ph>=p.ton+p.dur)nOff++}
 return {tm,a,xl,RP,env,Vn,h,ref,fr,nT,nOn,nOff,cyc,ak,xk}}};
return M})();
