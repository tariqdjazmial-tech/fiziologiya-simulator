(window.__M=window.__M||{})["thermo"]={
params0:()=>({ta:26,hum:40,wind:0.1,clo:0.6,pyro:0,anti:0,act:0,water:0,Tc0:37,set0:37,A:1.8,M0:85,shmax:350,nst:0.15,swmax:1.5}),
init:p=>({Tc:p.Tc0,Ts:p.Tc0-3,Tset:p.set0}),
ps:T=>0.611*Math.exp(17.27*T/(T+237.3)),
derived(s,p){const cl=(x,a,b)=>Math.min(b,Math.max(a,x)),A=p.A;
 const err=(s.Tc-s.Tset)+0.05*(s.Ts-34);
 const reg=cl((s.Tc-29.5)/5,0,1);
 const fail=cl(42-s.Tc,0,1);
 const sbf=cl(0.19*Math.exp(3*reg*err),0.02,4);
 const K=9.5+64*sbf;
 const shiv=p.shmax*cl((-err-0.2)/1.0,0,1)*reg;
 const nst=p.nst*p.M0*cl(-err/1.0,0,1)*reg;
 const M=p.M0*Math.pow(1.1,s.Tc-37)+p.act+shiv+nst;
 const qcs=K*(s.Tc-s.Ts);
 const w=p.water?1:0,hc=w?200:Math.max(3.1,8.3*Math.pow(p.wind,0.6)),hr=w?0:4.7,Icl=w?0:0.155*p.clo;
 const tcl=p.ta+(s.Ts-p.ta)/(1+Icl*(hr+hc));
 const rad=A*hr*(tcl-p.ta),conv=A*hc*(tcl-p.ta),cond=w?0:0.4*(s.Ts-p.ta);
 const emax=w?0:Math.max(0,A*(this.ps(s.Ts)-p.hum/100*this.ps(p.ta))/(0.0276*p.clo+1/(16.5*hc)));
 const sweat=p.swmax*cl((err-0.1)/0.9,0,1)*fail;
 const ereq=sweat*675+20;
 const ev=w?0:Math.min(ereq,emax+5);
 const drip=w?0:Math.max(0,ereq-ev)/675;
 const loss=rad+conv+cond+ev,bal=M-loss;
 return {set:s.Tset,err,sbf,K,shiv,nst,M,qcs,hc,rad,conv,cond,dry:rad+conv+cond,emax,sweat,ereq,ev,drip,loss,bal,
  vaso:Math.log(sbf/0.02)/Math.log(200),tremor:shiv/p.shmax}},
step(s,p,dt){const d=this.derived(s,p),tgt=37+p.pyro*(1-p.anti),hs=0.5*d.shiv;
 const Tc=Math.min(44,Math.max(20,s.Tc+60*(d.M-hs-d.qcs)/194000*dt));
 const Ts=Math.min(45,Math.max(-5,s.Ts+60*(d.qcs+hs-d.dry-d.ev)/48600*dt));
 return {Tc,Ts,Tset:s.Tset+(tgt-s.Tset)*dt/15}}};
