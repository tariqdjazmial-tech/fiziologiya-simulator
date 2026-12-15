// Женска полова ос и менструален цикъл — референтен модел (spec: design/topics/menst/spec.json).
// Време: ДНИ (dt ≤ 0,02). Хормоните следват целеви стойности с експоненциална релаксация (стабилно при всяко dt).
// Хипоталамус: честота на пулсовете на GnRH (gnf, пулса/h) — бавни пулсове → FSH, бързи → LH; P4 забавя пулсовете.
// Яйчник: един водещ фоликул Dfol (mm) — FSH го набира (под ≈9 mm), после расте на LH+FSH (двуклетъчен модел);
// E2 > 200 pg/mL за ≈40 h → пик на LH → овулация 36 h след началото му → жълто тяло ≈14 дни (без hCG).
// Ендометриум (mm, хистологична дебелина по G&H; ехографската двойна ивица е ≈2×). Чист JS, без DOM.
(window.__M=window.__M||{})["menst"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),relax=(x,y,dt,tau)=>x+(y-x)*(1-Math.exp(-dt/tau));
const M={
params0:()=>({gn:100,res:100,andr:0,oc:0,hcg:0,
 f0:1.1,kPf:5,Fmax:95,Lmax:34,E2thr:200,E2hrs:40,tOv:1.5,Fth:4.5,kR:0.27,rDom:1.5,Dmax:24,
 kE:300,ocE:300,ocP:12,tLH:0.04,tFSH:0.2,tE:0.1,tP:0.15,tI:0.25,tB:0.5,rH:0.347,Hmax:1e5}),
init(p){const r=p.res/100;return {cday:0,ts:-1,E2h:0,Dfol:r>0?3:0,atr:0,ageCL:-1,CL:0,pk:0,ocL:p.oc?1:0,
 FSH:8,LH:5,E2:30,P4:0.4,InhA:4,InhB:40*Math.pow(r,0.7),hCG:0,endo:4.5,shed:5,BBT:36.45,
 nOv:0,nMen:0,lenLast:0,lhRun:0,lhRunDay:0,lhPk:0,lhPkDay:0,e2Run:0,e2Pk:0,p4Mid:0,lhMx:0}},
derived(s,p){const g=p.gn/100,andr=p.andr/100,r=p.res/100,ocOn=p.oc&&s.pk<21?1:0;
 const P4h=s.P4*(1-0.7*andr)+s.ocL*p.ocP;                       // андрогените намаляват чувствителността към P4
 const gnf=p.f0*g*(1+0.5*andr)/(1+P4h/p.kPf);                  // пулса/h: норма ≈1 (фоликуларна), ≈0,3 (лутеална)
 const S=s.ts>=0?Math.exp(-0.5*Math.pow((s.ts-0.8)/0.33,2)):0; // пик на LH: максимум 19 h след началото, ≈48 h общо
 const arom=s.FSH/(s.FSH+2.5),thec=s.LH/(s.LH+2),troph=Math.min(1.2,arom*thec/0.48);
 const sel=1/(1+Math.exp(-(s.Dfol-9)/1.2));                     // 0 = кохорта (FSH), 1 = доминантен (LH+FSH)
 const afc=Math.round(8*Math.pow(r,0.7)*(1+2.2*andr)*(ocOn?0.8:1));
 const A4=0.4+Math.max(r,0.25)*(0.6+0.8*s.LH/(s.LH+8))*(1+2*andr);
 const day=Math.floor(s.cday)+1,ga=s.hCG>0?(s.cday)/7:0;
 const tau=5-s.shed,flow=s.shed>0?40*tau*Math.exp(-tau)*(p.oc?0.5:1):0;
 const ph=s.hCG>=5?4:r<=0.02?7:ocOn||(p.oc&&s.shed<=0)?5:s.shed>0?0:S>0.05&&s.ageCL<0?2:s.ageCL>=0?3:s.cday>45?6:1;
 return {gnf,surge:S,arom,thec,troph,sel,afc,A4,LHFSH:s.LH/Math.max(0.1,s.FSH),day,ga,flow,pill:ocOn,ph,
  pf:Math.min(1,s.E2h/p.E2hrs),ov:s.ageCL>=0&&s.ageCL<1?1-s.ageCL:0}},
step(s,p,dt){const d=M.derived(s,p),g=p.gn/100,andr=p.andr/100,r=p.res/100,ocL=s.ocL;
 // --- хипофиза: FSH и LH ---
 const E2f=s.E2+ocL*p.ocE,P4f=s.P4+ocL*p.ocP,f=d.gnf;
 const dF=g*f/(1+Math.pow(f/0.6,2))/0.265,dL=g*Math.pow(f,0.4)*(1+s.P4/4)*(1+3*andr); // P4: по-редки, но по-високи пулсове на LH
 const fbF=1/(1+Math.pow(E2f/15,0.6))/(1+s.InhB/25+s.InhA/15)/(1+P4f/8);
 const pos=0.2*E2f*E2f/(E2f*E2f+100*100)/(1+Math.pow(P4f/1.5,2)); // E2 сенсибилизира гонадотрофите; P4/прогестин блокира
 const fbL=1/(1+Math.pow(E2f/12,1.8))+pos;
 const surgeOK=(1-ocL)*Math.min(1,g/0.5);
 const FSHt=p.Fmax*dF*fbF+9*g*d.surge*surgeOK, LHt=p.Lmax*dL*fbL+55*g*d.surge*surgeOK;
 // --- фоликул ---
 const Dcap=Math.max(7,p.Dmax*(1-0.85*andr)),resG=r/(r+0.05);
 let gr=((1-d.sel)*p.kR*Math.max(0,s.FSH-p.Fth)+d.sel*p.rDom*d.troph)*resG;
 if(d.troph<0.35&&s.Dfol>3)gr-=0.6*(s.Dfol-3)*(0.35-d.troph)/0.35; // без FSH/LH (ОК) избраният фоликул атрезира
 if(s.ageCL>=0&&s.ageCL<9)gr*=0;                                // жълтото тяло: кохортата чака спада на P4/инхибин A
 s.Dfol=gr<0?s.Dfol+gr*dt:s.Dfol<Dcap?s.Dfol+gr*dt*(1-Math.pow(s.Dfol/Dcap,4)):Dcap;
 if(s.Dfol>=14&&s.Dfol>=0.92*Dcap&&s.ts<0&&s.ageCL<0)s.atr+=dt;else s.atr=Math.max(0,s.atr-dt);
 if(s.atr>6){s.Dfol=3*Math.min(1,r*5);s.atr=0}                  // атрезия на застоял фоликул → нова кохорта
 // --- положителна обратна връзка и овулация ---
 if(s.E2>p.E2thr&&s.P4<2&&ocL<0.1&&s.ts<0&&s.ageCL<0)s.E2h+=24*dt;else if(s.E2<0.9*p.E2thr)s.E2h=Math.max(0,s.E2h-48*dt);
 if(s.E2h>=p.E2hrs&&s.ts<0&&g>0.2){s.ts=0;s.E2h=0}
 if(s.ts>=0){const t0=s.ts;s.ts+=dt;
  if(t0<p.tOv&&s.ts>=p.tOv&&s.Dfol>=14){s.ageCL=0;s.nOv++;s.Dfol=2*Math.min(1,r*5)}
  if(s.ts>2.6)s.ts=-1}
 // --- жълто тяло и hCG ---
 if(s.ageCL>=0){s.ageCL+=dt;
  if(p.hcg&&s.ageCL>=8){s.hCG=s.hCG<5?5:s.hCG+dt*p.rH*s.hCG*(1-s.hCG/p.Hmax)}   // имплантация ≈8 дни след овулацията; удвояване ≈2 дни
  const up=1-Math.exp(-s.ageCL/2.2),down=1/(1+Math.exp((s.ageCL-11)/1.3)),hS=s.hCG/(s.hCG+8);
  s.CL=up*Math.max(down,hS);
  if(s.ageCL>=7&&s.ageCL-dt<7)s.p4Mid=s.P4}
 // --- стероиди и инхибини (цели) ---
 const Sx=s.ts>=0?Math.min(1,s.ts/0.8):0,hc=s.hCG;
 const Edom=p.kE*Math.pow(s.Dfol/20,3)*d.troph*(1-0.6*Sx);
 const E2t=8+22*r*s.FSH/(s.FSH+4)+Edom+140*s.CL+700*hc/(hc+30000);
 const P4t=0.3+1.2*Sx+16*s.CL+15*hc/(hc+3000);
 const InhBt=Math.pow(r,0.7)*(1+0.8*andr)*(10+90*s.FSH/(s.FSH+5)*(1-0.7*d.sel))*(1-0.85*s.CL);
 const InhAt=3*Math.min(1,r*5)+30*Math.pow(s.Dfol/20,3)+55*s.CL;
 s.FSH=relax(s.FSH,FSHt,dt,p.tFSH);s.LH=relax(s.LH,LHt,dt,p.tLH);
 s.E2=relax(s.E2,E2t,dt,p.tE);s.P4=relax(s.P4,P4t,dt,p.tP);
 s.InhB=relax(s.InhB,InhBt,dt,p.tI);s.InhA=relax(s.InhA,InhAt,dt,p.tI);
 s.ocL=relax(s.ocL,d.pill,dt,1);                                  // EE + прогестин: ≈1 ден до спад
 s.BBT=relax(s.BBT,36.45+0.4*s.P4*s.P4/(s.P4*s.P4+16),dt,p.tB);
 // --- менструация (спад на P4) и кървене от отнемане при ОК ---
 const pk0=s.pk;if(p.oc){s.pk+=dt;if(s.pk>=28)s.pk-=28}
 const lut=s.ageCL>=9&&s.P4<2&&s.hCG<5,wd=p.oc&&pk0<23&&s.pk>=23;
 if((lut||wd)&&s.shed<=0){s.shed=5;s.nMen++;s.lenLast=s.cday;s.cday=0;
  s.lhPk=s.lhRun;s.lhPkDay=s.lhRunDay;s.e2Pk=s.e2Run;s.lhRun=0;s.e2Run=0;
  if(lut){s.ageCL=-1;s.CL=0}}
 // --- ендометриум ---
 const Pf=P4f/(P4f+3),Ef=s.E2*s.E2/(s.E2*s.E2+120*120);
 if(s.shed>0){s.shed-=dt;s.endo=Math.max(1,s.endo-dt*0.9*(s.endo-1))}
 else s.endo=cl(s.endo+dt*(0.9*Ef*(1-Pf)*(1-s.endo/8)+1.0*Pf*Ef*(1-s.endo/7)-0.02*(s.endo-1)),1,8);
 s.cday+=dt;
 if(s.LH>s.lhRun){s.lhRun=s.LH;s.lhRunDay=Math.floor(s.cday)+1}
 s.e2Run=Math.max(s.e2Run,s.E2);s.lhMx=Math.max(s.lhMx,s.LH);
 return s}
};
return M})();
