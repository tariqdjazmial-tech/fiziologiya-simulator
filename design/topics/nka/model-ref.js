/* Na⁺/K⁺-ATP-аза: референтен модел. Време в min, концентрации в mmol/L, Vm в mV.
   Кинетика: Post–Albers, 4 обобщени състояния (E1 → E1P(3Na) → E2P → E2(2K)), константи по Smith & Crampin 2004 (от стария изглед).
   Клетка: помпа + GHK течове на Na⁺, K⁺, Cl⁻ + непроникващи аниони; обемът следва осмотичното равновесие (Tosteson & Hoffman 1960). */
(window.__M=window.__M||{})["nka"]=(function(){
const K={k1f:755.4,k1b:123.8,k2f:346.0,k2b:28.78,k3f:1438.8,k3b:57050,k4f:230.2,k4b:28.78,KNai0:6,KNao0:60,KKi:18.5,KKo:0.4,KATP:0.6,D:-0.031,ADP:0.05,Pi:1,H:1e-4};
const S0={Nai:11.794,Ki:140.178,Cli:5.596,vol:1};
const rtf=T=>8.314*(273.15+T)/96.485;
/* стационарна скорост на един цикъл: c={Nai,Ki,Nao,Ko,ATP,V,T} → {v (цикъла/s), occ[4]} */
function pump(c){const p=K,T=c.T==null?37:c.T,q=Math.pow(3,(T-37)/10),u=(c.V==null?-80:c.V)/rtf(T)/3;
 const nai=Math.max(0,c.Nai)/(p.KNai0*Math.exp(p.D*u)),nao=Math.max(0,c.Nao==null?142:c.Nao)/(p.KNao0*Math.exp((1+p.D)*u)),ki=(c.Ki==null?140:c.Ki)/p.KKi,ko=Math.max(0,c.Ko)/p.KKo,atp=Math.max(0,c.ATP)/p.KATP;
 const Di=Math.pow(1+nai,3)+Math.pow(1+ki,2)-1,De=Math.pow(1+nao,3)+Math.pow(1+ko,2)-1;
 const f=[p.k1f*nai*nai*nai/Di,p.k2f,p.k3f*ko*ko/De,p.k4f*atp/(1+atp)].map(x=>x*q),b=[p.k1b*p.ADP,p.k2b*nao*nao*nao/De,p.k3b*p.Pi*p.H/(1+atp),p.k4b*ki*ki/Di].map(x=>x*q);
 const N=[0,1,2,3].map(i=>{let tot=0;for(let rem=0;rem<4;rem++){let pr=1;for(let j=0;j<4;j++){if(j===i)continue;let fw=false;for(let k=0;k<(i-j+4)%4;k++)if((j+k)%4===rem)fw=true;pr*=fw?b[(j+3)%4]:f[j]}tot+=pr}return tot});
 const S=N[0]+N[1]+N[2]+N[3];return {v:(f[0]*f[1]*f[2]*f[3]-b[0]*b[1]*b[2]*b[3])/S,occ:N.map(x=>x/S)}}
/* дял блокирани помпи: гликозидът и K⁺ отвън се конкурират за E2P */
function inh(p){const d=Math.max(0,p.dig),g=d>0?d/(d+p.Kdig*(1+Math.max(0,p.Ko)/p.KKdig)):0;return 1-(1-g)*(1-Math.min(1,Math.max(0,p.ouab)))}
/* GHK поток навън, mmol/(L·min) */
function ghk(P,z,Ci,Co,V,RTF){const u=z*V/RTF;if(Math.abs(u)<1e-6)return P*(Ci-Co);return P*u*(Ci-Co*Math.exp(-u))/(1-Math.exp(-u))}
function flows(s,p,V,act,RTF){const v=act>0?pump({Nai:s.Nai,Ki:s.Ki,Nao:p.Nao,Ko:p.Ko,ATP:p.ATP,V,T:p.T}).v:0,Jp=p.cp*act*v;
 const lNa=ghk(p.PNa0*p.PNa,1,s.Nai,p.Nao,V,RTF),lK=ghk(p.PK,1,s.Ki,p.Ko,V,RTF),lCl=ghk(p.PCl,-1,s.Cli,p.Clo,V,RTF);
 return {v,Jp,lNa,lK,lCl,I:lNa+lK-lCl+Jp}}
function solve(s,p,act,RTF){let a=-200,b=100,m=0;for(let k=0;k<40;k++){m=(a+b)/2;if(flows(s,p,m,act,RTF).I>0)b=m;else a=m}return m}
const M={
 params0:()=>({Ko:4,ATP:5,dig:0,PNa:1,T:37,ouab:0,Nao:142,Clo:110,Osm:290,PNa0:0.01,PK:0.3,PCl:0.15,cp:0.047,Kdig:1,KKdig:1,Jrest:2.956,dens:0.016}),
 init:p=>({t:0,Nai:S0.Nai,Ki:S0.Ki,Cli:S0.Cli,vol:S0.vol}),
 pump,inh,
 step(s,p,dt){const RTF=rtf(p.T),act=1-inh(p),n=Math.max(1,Math.ceil(dt/0.05)),h=dt/n;let Nai=s.Nai,Ki=s.Ki,Cli=s.Cli,vol=s.vol;
  const NX=p.Osm-(S0.Nai+S0.Ki+S0.Cli);
  for(let i=0;i<n;i++){const c={Nai,Ki,Cli},V=solve(c,p,act,RTF),F=flows(c,p,V,act,RTF);
   const a=[Math.max(0.05,Nai*vol+h*(-F.lNa-3*F.Jp)),Math.max(0.05,Ki*vol+h*(-F.lK+2*F.Jp)),Math.max(0.05,Cli*vol+h*(-F.lCl))];
   vol=(a[0]+a[1]+a[2]+NX)/p.Osm;Nai=a[0]/vol;Ki=a[1]/vol;Cli=a[2]/vol}
  return {t:s.t+dt,Nai,Ki,Cli,vol}},
 derived(s,p){const RTF=rtf(p.T),bl=inh(p),act=1-bl,Vm=solve(s,p,act,RTF),F=flows(s,p,Vm,act,RTF),V0=act>0?solve(s,p,0,RTF):Vm;
  const o=pump({Nai:s.Nai,Ki:s.Ki,Nao:p.Nao,Ko:p.Ko,ATP:p.ATP,V:Vm,T:p.T}).occ;
  return {Vm,EK:RTF*Math.log(p.Ko/s.Ki),ENa:RTF*Math.log(p.Nao/s.Nai),v:F.v,vEff:F.v*act,Jp:F.Jp,JNa:3*F.Jp,JK:2*F.Jp,Ip:F.v*act*p.dens,dVp:Vm-V0,
   block:bl*100,E1:o[0]*act*100,E1P:o[1]*act*100,E2P:o[2]*act*100,E2K:o[3]*act*100,volPct:s.vol*100,atpShare:100*F.Jp/(F.Jp+p.Jrest),leakNa:-F.lNa,leakK:F.lK}}
};
return M})();
