(window.__M=window.__M||{})["energy"]={
params0:()=>({sex:1,W0:70,H:175,age:25,intake:2600,pal:1.4,thy:1.0,leak:0.2,carb:40}),
init:p=>({W:p.W0}),
derived(s,p){const W=s.W,c=p.carb/100,L0=0.2,uf=(1-L0)/(1-p.leak);
 const bmr0=(10*W+6.25*p.H-5*p.age+(p.sex?5:-161)),bmr=bmr0*p.thy*uf,aee=bmr*(p.pal-1),tef=0.10*p.intake*uf,tee=bmr+aee+tef,bal=p.intake-tee;
 const rq=0.70+0.30*c,eq=4.686+(rq-0.707)/0.293*0.361,o2L=tee/eq,vo2=o2L/1.44,o2mol=o2L/22.4,apo=4.6+0.73*c,atp=o2mol*apo*(1-p.leak);
 return {vo2b:bmr/eq/1.44,po_max:apo/2,bmr,aee,tef,tee,bal,dW:7*bal/7700,rq,eq,vo2,vco2:vo2*rq,bmi:W/Math.pow(p.H/100,2),o2mol,po:apo/2*(1-p.leak),atp_mol:atp,atp_kg:atp*0.507,eff:100*atp*12/tee,heat:100-100*atp*12/tee,pw:tee*0.04843}},
step(s,p,dt){const d=this.derived(s,p);return {W:Math.max(30,s.W+d.dW*dt)}}};
