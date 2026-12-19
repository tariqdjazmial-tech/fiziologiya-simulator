// Референтен модел за neuron3d: кабел от 6 сома/хълмче + 100 аксонни сегмента с Hodgkin–Huxley канали.
// Ядрото (vtrap, CAB_NS, CAB_NA, makeCable, stepCable, settleCable) е пренесено от site/index.html (ред 506, 702–722).
// Единствената добавка в stepCable е множителят c.phi (Q10) за вратите; при phi = 1 резултатът е побитово същият.
// Единици: mV, ms, µA/cm², mS/cm², µF/cm². Чист JS, без DOM.
(function () {
function vtrap(x,y){return Math.abs(x/y)<1e-6? y*(1-x/y/2) : x/(Math.exp(x/y)-1)}
const CAB_NS=6,CAB_NA=100;
function makeCable(o){
  const N=CAB_NS+CAB_NA,c={N,V:new Float64Array(N).fill(-65),m:new Float64Array(N).fill(0.053),h:new Float64Array(N).fill(0.596),n:new Float64Array(N).fill(0.318),
    C:new Float64Array(N),gNa:new Float64Array(N),gK:new Float64Array(N),gL:new Float64Array(N),node:new Uint8Array(N),gc:o.myelin?30:10,dt:o.myelin?0.0005:0.005};
  for(let i=0;i<N;i++){let s=1,C=1,gl=0.3,nd=1;
    if(i<CAB_NS-2)s=0.4;else if(i<CAB_NS)s=1.6;
    else if(o.myelin){if((i-CAB_NS)%8!==0){s=0;C=0.04;gl=0.005;nd=0}else s=3}
    c.C[i]=C;c.gNa[i]=120*s*o.na;c.gK[i]=s>0?36*Math.max(s,0.4)*o.k:0;c.gL[i]=gl;c.node[i]=nd}
  c.dV=new Float64Array(N);return c}
function stepCable(c,I,idx){
  const {N,V,m,h,n,dV}=c,dt=c.dt,dg=dt*(c.phi||1);
  for(let i=0;i<N;i++){const v=V[i];
    if(c.gNa[i]>0||c.gK[i]>0||c.node[i]){
      const am=0.1*vtrap(-(v+40),10),bm=4*Math.exp(-(v+65)/18),ah=0.07*Math.exp(-(v+65)/20),bh=1/(1+Math.exp(-(v+35)/10)),an=0.01*vtrap(-(v+55),10),bn=0.125*Math.exp(-(v+65)/80);
      m[i]+=dg*(am*(1-m[i])-bm*m[i]);h[i]+=dg*(ah*(1-h[i])-bh*h[i]);n[i]+=dg*(an*(1-n[i])-bn*n[i])}
    const iNa=c.gNa[i]*m[i]*m[i]*m[i]*h[i]*(v-50),iK=c.gK[i]*Math.pow(n[i],4)*(v+77),iL=c.gL[i]*(v-(c.node[i]?-54.4:-65));
    let ic=0;if(i>0)ic+=c.gc*(V[i-1]-v);if(i<N-1)ic+=c.gc*(V[i+1]-v);
    dV[i]=(-(iNa+iK+iL)+ic+((i===idx||i===idx+1)?I:0))/c.C[i]}
  for(let i=0;i<N;i++)V[i]+=dt*dV[i];
}
function settleCable(c){for(let t=0;t<30;t+=c.dt)stepCable(c,0,-5)}

// ---- обвивка ----
const N = CAB_NS + CAB_NA, AIS = CAB_NS - 1, TERM = N - 1, MID = CAB_NS + 48;
const LES0 = 24;          // първият оголен интернодий започва след възела при аксонен сегмент 24
const T0 = 1, TSTIM = 1;  // стимулът започва 1 ms след началото и трае 1 ms (както trigger в стария изглед)
const SEG_MM = 0.125;     // учебен мащаб: 8 сегмента = 1 интернодий = 1 mm (Guyton гл. 5: възли на 1–3 mm)
const VX = -20;           // mV, ниво за отчитане на фронта
const M = {
  CAB_NS, CAB_NA, makeCable, stepCable, settleCable, vtrap,
  params0() { return { myelin: 0, na: 1, k: 1, amp: 40, site: "soma", T: 37, demyN: 0, demyDeg: 1, demyNa: 1 }; },
  init(p) {
    const c = makeCable({ myelin: p.myelin ? 1 : 0, na: p.na, k: p.k });
    c.phi = Math.pow(3, ((p.T == null ? 37 : p.T) - 37) / 10);
    const nd = p.myelin ? Math.max(0, Math.min(8, Math.round(p.demyN || 0))) : 0, dg = Math.max(0, Math.min(1, p.demyDeg == null ? 1 : p.demyDeg));
    for (let k = 0; k < nd; k++) for (let j = 1; j < 8; j++) {
      const i = CAB_NS + LES0 + 8 * k + j; c.C[i] = 0.04 + 0.96 * dg; c.gL[i] = 0.005 + 0.295 * dg;
    }
    for (let k = 1; k <= nd; k++) c.gNa[CAB_NS + LES0 + 8 * k] *= (p.demyNa == null ? 1 : p.demyNa);
    settleCable(c);
    const a = p.site === "mid" ? CAB_NS + 56 : CAB_NS + 8, b = CAB_NS + 96;
    return { c, t: 0, iA: a, iB: b, tA: -1, tB: -1, tAIS: -1, tTerm: -1, nAP: 0, nAIS: 0,
      pkSoma: c.V[0], pkAIS: c.V[AIS], pkTerm: c.V[TERM], pA: c.V[a], pB: c.V[b], pS: c.V[AIS], pT: c.V[TERM] };
  },
  step(s, p, dt) {
    const c = s.c, V = c.V, n = Math.max(1, Math.round(dt / c.dt)), idx = p.site === "mid" ? MID : 0;
    for (let k = 0; k < n; k++) {
      stepCable(c, (s.t >= T0 && s.t < T0 + TSTIM) ? p.amp : 0, idx); s.t += c.dt;
      const vA = V[s.iA], vB = V[s.iB], vS = V[AIS], vT = V[TERM];
      if (s.tA < 0 && s.pA < VX && vA >= VX) s.tA = s.t;
      if (s.tB < 0 && s.pB < VX && vB >= VX) s.tB = s.t;
      if (s.pS < VX && vS >= VX) { s.nAIS++; if (s.tAIS < 0) s.tAIS = s.t; }
      if (s.pT < VX && vT >= VX) { s.nAP++; if (s.tTerm < 0) s.tTerm = s.t; }
      s.pA = vA; s.pB = vB; s.pS = vS; s.pT = vT;
      if (V[0] > s.pkSoma) s.pkSoma = V[0]; if (vS > s.pkAIS) s.pkAIS = vS; if (vT > s.pkTerm) s.pkTerm = vT;
    }
    return s;
  },
  derived(s, p) {
    const c = s.c, ok = s.tA > 0 && s.tB > s.tA, v = ok ? (s.iB - s.iA) / (s.tB - s.tA) : 0;
    return {
      Vm_soma: c.V[0], Vm_AIS: c.V[AIS], Vm_term: c.V[TERM],
      Vpk_soma: s.pkSoma, Vpk_AIS: s.pkAIS, Vpk_term: s.pkTerm,
      reached: s.tTerm > 0 ? 1 : 0, t_arr: s.tTerm > 0 ? s.tTerm - T0 : -1, t_AIS: s.tAIS > 0 ? s.tAIS - T0 : -1,
      v_seg: v, v_ms: v * SEG_MM, nAP: s.nAP, nAIS: s.nAIS, phi: c.phi
    };
  }
};
(window.__M = window.__M || {})["neuron3d"] = M;
})();
