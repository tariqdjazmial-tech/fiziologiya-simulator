// Хемостаза и коагулационна каскада — референтен модел (spec: design/topics/hemost/spec.json).
// Време: СЕКУНДИ след нараняване. Чист JS, без DOM. Клетъчен модел на коагулацията (Hoffman & Monroe; G&H гл. 37).
// Активностите на факторите са в % от нормата (норма 100). Тромбинът (IIa) се интегрира безразмерно (Th)
// и се докладва в nM чрез TU; фибринът — като дял от наличния фибриноген (fb = fbg/3 г/л) → % и g/L.
// Автокаталитичен (праг) взрив: малко тромбин от TF–VIIa → активира V, VIII, XI и тромбоцитите → теназа (IXa·VIIIa)
// и протромбиназа (Xa·Va) на тромбоцитната PS-мембрана (S) → тромбинов изблик; AT(+хепарин), APC и TFPI го спират.
// Лаборатория (PT/INR, aPTT, TT) се смята чрез вътрешни симулации с реагент (mode) и норма за референт.
// Числа и съотношения: G&H 14 изд. гл. 37 (PT 12 s, aPTT 30 s, TT ~16 s, BT ~2–9 min, фибриноген 2–4 g/L,
// тромбоцити 150–400×10⁹/L; тромбинов пик ~300–400 nM в тест за генерация на тромбин). Кинетиката е учебна (качествена).
(window.__M=window.__M||{})["hemost"]=(function(){
const TU=46;          // nM на единица безразмерен тромбин (нормален пик ≈350 nM)
const SUB=0.05;       // вътрешна стъпка (s) за стабилна интеграция
const clot=(s,p)=>{const fb=Math.max(0.01,p.fbg/3),plt=p.plt;
  return Math.min(1, 0.35*Math.min(1,s.plug)/Math.min(1,Math.max(0.05,plt/250))*Math.min(1,plt/150)*(p.pf/100)
    + 0.65*Math.min(1,s.Ffrac/Math.max(0.3,Math.min(1,fb)))*Math.min(1,fb*1.6));};
const M={
params0:()=>({tf:1,plt:250,pf:100,vwf:100,fbg:3,tpa:100,
  f2:100,f5:100,f7:100,f8:100,f9:100,f10:100,f11:100,f12:100,
  at:100,pc:100,tfpi:100,hep:0,leiden:0}),
init:(p)=>({t:0,IXa:0,Xa:0,Th:0,Ffrac:0,Pls:0,APC:0,plug:0,X13:0,spasm:0,loss:0,Thpk:0,tc:-1}),
// производни (nM/s за IXa,Xa,Th; дял/s за останалите); mode: null=рана, "pt","aptt","tt"=лаб. реагент
der(s,p,mode){const a=k=>p[k]/100;
  const at=a("at")*(1+p.hep*9);                               // хепарин ×10 антитромбин
  const plt=Math.min(1.3,p.plt/250), fb=p.fbg/3;
  const S=mode?1:0.12+0.88*s.plug;                            // PS-мембрана за теназа/протромбиназа
  const tfpi=1/(1+(p.tfpi/100)*1.2*s.Xa);                     // TFPI гаси TF–VIIa–Xa
  const ext=(mode==="aptt"||mode==="tt")?0:(mode==="pt"?6:p.tf)*a("f7")*Math.exp(-s.t/(mode?400:60))*tfpi;
  const contact=mode==="aptt"?0.004*a("f12"):(mode?0:0.0004*a("f12"));
  const apc=1/(1+4*s.APC);
  const V8=a("f8")*(0.04+s.Th/(s.Th+0.04))*apc;               // VIIIa (тромбин-активиран, ↓ от APC)
  const V5=a("f5")*s.Th/(s.Th+0.02)*(p.leiden?1/(1+0.4*s.APC):apc); // Va (Лайден: резистентен на APC)
  const dir=mode==="pt"?0.25:0.02;                            // PT: TF–VIIa активира X директно (не зависи от VIII/IX)
  const d={};
  d.IXa=a("f9")*(0.012*ext+(contact+0.06*s.Th)*a("f11"))-0.06*at*s.IXa;
  d.Xa =a("f10")*(dir*ext+2.2*s.IXa*V8*S)-0.12*at*s.Xa;       // теназа IXa·VIIIa (+ директно от TF–VIIa в PT)
  d.Th =a("f2")*(0.9*s.Xa*(0.04+V5)*S)-0.07*at*s.Th;          // протромбиназа Xa·Va → тромбин
  d.Ffrac=0.6*s.Th*s.Th/(s.Th*s.Th+1)*(fb>0?(fb-s.Ffrac):0)-0.05*s.Pls*s.Ffrac*(1-0.95*s.X13);
  d.X13=0.04*s.Th*(1-s.X13);                                  // XIIIa омрежва (пази от лизис)
  d.Pls=0.0007*a("tpa")*s.Ffrac*(1+2*Math.max(0,a("tpa")-1))-0.004*s.Pls;
  d.APC=0.03*a("pc")*s.Th-0.003*s.APC;                        // тромбин–тромбомодулин → протеин C
  d.plug=mode?0:(0.012*a("vwf")*p.tf+0.25*s.Th)*plt*a("pf")*(Math.min(1,plt*1.1)-s.plug);
  d.spasm=mode?0:(0.5*p.tf*(0.4+0.6*s.Th/(s.Th+0.3)))*(1-s.spasm)-0.03*s.spasm; // ендотелин/TXA₂
  return d;},
step(s,p,dt,mode){const n=Math.max(1,Math.ceil(dt/SUB)),h=dt/n;
  for(let i=0;i<n;i++){const d=M.der(s,p,mode);for(const k in d)s[k]=Math.max(0,s[k]+d[k]*h);
    s.t+=h; if(s.Th>s.Thpk)s.Thpk=s.Th;
    const c=clot(s,p); if(s.tc<0&&c>0.5)s.tc=s.t;
    if(!mode)s.loss+=p.tf*(1-c)*(1-c)*(1-0.5*s.spasm)*h*0.6;}
  return s;},
// вътрешна симулация за лабораторен тест: връща времето (s) до поява на фибрин
raw(p,mode){let s=M.init(p);const N=Math.ceil(240/0.1),thr=0.15*Math.min(1,p.fbg/3)+0.02;
  for(let i=0;i<N;i++){M.step(s,p,0.1,mode);if(s.Ffrac>thr)return s.t;}return 240;},
_ref:null,_lab:{},
labs(p){const key=[p.f2,p.f5,p.f7,p.f8,p.f9,p.f10,p.f11,p.f12,p.fbg,p.at,p.hep,p.vwf,p.plt,p.pf,p.leiden,p.tfpi].join(",");
  if(M._lab[key])return M._lab[key];
  if(!M._ref){const n=M.params0();M._ref={pt:M.raw(n,"pt"),aptt:M.raw(n,"aptt"),tt:M.raw(n,"tt")};}
  const pt=12*M.raw(p,"pt")/M._ref.pt, aptt=30*M.raw(p,"aptt")/M._ref.aptt;
  const tt=16*M.raw(p,"tt")/M._ref.tt*(1+p.hep*5);
  const pltf=Math.min(1,p.plt/200), vw=Math.min(1,p.vwf/100*0.9+0.1);
  const bt=Math.min(30, 2.5/Math.pow(Math.max(0.03,pltf*(p.pf/100)*vw),0.9)); // min (норма ≈2–9)
  const r={pt,inr:Math.pow(pt/12,1.15),aptt,tt,bt};
  return M._lab[key]=r;},
derived(s,p){const L=M.labs(p),fb=p.fbg/3;
  return {
    IIa:s.Th*TU, Tpeak:s.Thpk*TU, Xa:s.Xa, IXa:s.IXa, APCa:s.APC,
    fibPct:Math.min(100,100*s.Ffrac/Math.max(1e-6,fb)), fibGL:s.Ffrac*3,
    plugPct:100*Math.min(1,s.plug), spasmPct:100*s.spasm, X13Pct:100*s.X13,
    plsPct:100*Math.min(1,s.Pls), ddimer:100*Math.min(1,s.Pls*(0.4+0.6*s.X13)),
    clotStr:100*clot(s,p), clotTime:(s.tc<0?NaN:s.tc), loss:s.loss,
    PT:L.pt, INR:L.inr, aPTT:L.aptt, TT:L.tt, BT:L.bt,
    ATact:p.at*(1+p.hep*9)};}
};
return M;})();
