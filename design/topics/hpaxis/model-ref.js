(window.__M=window.__M||{})["hpaxis"]={
params0:()=>({trh:100,pit:100,dest:0,iod:150,trab:0,levo:0,
 TSH0:2,F40:16,F30:5,V0:15,P4:85,fabs:0.75,h4:7,h3:1,tTSH:0.5,tTRH:0.25,tV:60,tE:3,
 kp:4.6,kh:1.0,wT4:0.7,Ki:50,Kt:1,b:0.1,xab:6,f3:0.2,gx:0.5}),
init:p=>({TRH:100,TSH:p.TSH0,fT4:p.F40,fT3:p.F30,V:p.V0,E:1}),
derived(s,p){const cl=(x,a,b)=>Math.min(b,Math.max(a,x));
 const T4n=s.fT4/p.F40,T3n=s.fT3/p.F30,F=p.wT4*T4n+(1-p.wT4)*T3n;
 const xT=s.TSH/p.TSH0,xab=p.trab/100*p.xab,x=xT+xab;
 const iodf=Math.min(1,p.iod*(150+p.Ki)/(150*(p.iod+p.Ki)));
 const G=p.b+(1-p.b)*x*(1+p.Kt)/(x+p.Kt);
 const sec4=p.P4*(s.V/p.V0)*iodf*G,abs4=p.fabs*p.levo;
 const T4t=(sec4+abs4)/p.P4*p.F40,T3t=p.F30*(p.f3*sec4/p.P4+(1-p.f3)*T4n);
 const TRHt=cl(p.trh*Math.exp(-p.kh*(F-1)),0,400);
 const TSHt=cl(p.TSH0*p.pit/100*s.TRH/100*Math.exp(-p.kp*(F-1)),0,200);
 const Vt=p.V0*(1-p.dest/100)*cl(Math.pow(x,p.gx),0.3,5);
 const E=s.E,BMR=E<1?100-45*(1-E):100+100*Math.tanh(0.5*(E-1));
 const HR=cl(70+25*(E-1),45,140);
 return {T4n,T3n,F,x,xab,iodf,G,sec4,abs4,T4t,T3t,TRHt,TSHt,Vt,BMR,HR,goiter:s.V>25?1:0}},
step(s,p,dt){const d=this.derived(s,p),r=t=>1-Math.exp(-dt/t),L=Math.LN2;
 return {TRH:s.TRH+(d.TRHt-s.TRH)*r(p.tTRH),TSH:s.TSH+(d.TSHt-s.TSH)*r(p.tTSH),
  fT4:s.fT4+(d.T4t-s.fT4)*r(p.h4/L),fT3:s.fT3+(d.T3t-s.fT3)*r(p.h3/L),
  V:s.V+(d.Vt-s.V)*r(p.tV),E:s.E+(d.T3n-s.E)*r(p.tE)}}};
