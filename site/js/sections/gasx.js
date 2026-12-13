/* ===== gasx: Газообмен, V/Q и транспорт на O₂ — модел за 3D и тестове (надгражда viewGasX в index.html) =====
   Уравненията (gxP50, gxS, gxC, gxPofC, gxSolve, gxUnit) са копирани дословно от index.html, за да се тестват с Node
   (design/tools/spec-test.mjs gasx) и да захранват поетапната 3D сцена (gasx-3d.js). Моделът е стационарен:
   step() само брои времето (за анимацията на еритроцитите), всичко останало е в derived().
   Guyton & Hall гл. 40–41; West, Respiratory Physiology гл. 3–6. Урокът, тестът (TESTS_GX) и експериментите (EXP_GX) остават. */
(function () {
  "use strict";
  const ID = "gasx";
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const GX_N=2.7;
  const gxP50=q=>26.8*Math.pow(10,0.48*(7.4-q.pH))*Math.pow(10,0.024*(q.temp-37))*(1+0.3*(q.dpg/100-1))*(1-0.55*q.co/100);
  const gxS=(P,p50)=>{const a=Math.pow(Math.max(P,0),GX_N);return a/(a+Math.pow(p50,GX_N))};
  const gxC=(P,q,p50)=>1.34*q.Hb*(1-q.co/100)*gxS(P,p50)+0.003*P;
  const gxPofC=(C,q,p50)=>{let a=0,b=700;for(let i=0;i<50;i++){const m=(a+b)/2;gxC(m,q,p50)<C?a=m:b=m}return (a+b)/2};
  // газовете в алвеолите и по дължината на капиляра
  function gxSolve(q){const p50=gxP50(q),Patm=760*Math.exp(-q.alt/8400),Fi=q.fio2/100,PIO2=Fi*(Patm-47),demand=250+2750*q.ex/100,VCO2=200+2800*q.ex/100,CO=5+15*q.ex/100;
    const PACO2=Math.min(150,0.863*VCO2/Math.max(0.3,q.VA)),PAO2=Math.max(5,PIO2-PACO2*(Fi+(1-Fi)/0.8)),tt=Math.max(0.22,0.75*Math.pow(5/CO,0.85)),s=q.sh/100;
    let Pv=40,prof=[],Cc,Ca,Cv,Pend,VO2;
    for(let it=0;it<25;it++){let P=Pv;prof=[[0,P]];const n=120,h=tt/n;for(let i=1;i<=n;i++){const dS=(gxS(P+0.5,p50)-gxS(P-0.5,p50)),cap=1+1.34*q.Hb*(1-q.co/100)*dS/0.003;P+=h*250*q.D/100*(1+2*q.ex/100)*(PAO2-P)/cap;if((PAO2-Pv)*(PAO2-P)<0)P=PAO2;prof.push([i*h,P])}
      Pend=P;Cc=gxC(Pend,q,p50);
      // Фик + смесване при шънт. При недостиг горната граница е пълна екстракция.
      Cv=Math.max(0,Cc-demand/(10*CO*(1-s)));
      Ca=(1-s)*Cc+s*Cv;
      VO2=10*CO*(Ca-Cv);
      const nPv=gxPofC(Cv,q,p50);if(Math.abs(nPv-Pv)<0.05)break;Pv=Pv+0.6*(nPv-Pv)}
    const PaO2=gxPofC(Ca,q,p50),PaCO2=PACO2+2*s;
    return {p50,Patm,PIO2,PACO2,PAO2,PaO2,PaCO2,Pv,Pend,prof,tt,Ca,Cv,Cc,SaO2:gxS(PaO2,p50)*(1-q.co/100),SvO2:gxS(Pv,p50),VO2,VCO2,CO,DO2:CO*Ca*10,AaG:PAO2-PaO2}}
  // отделно звено с дадено V/Q
  function gxUnit(r,PIO2,Cv,PvCO2,q,p50){const Ccv=0.67*PvCO2+21;if(r<=0.001)return {O:gxPofC(Cv,q,p50),C:PvCO2};if(r>=99)return {O:PIO2,C:0};
    const PC=8.63*(Ccv-21)/(r+8.63*0.67),PvO=gxPofC(Cv,q,p50);let a=PvO,b=PIO2;for(let i=0;i<50;i++){const m=(a+b)/2,rr=8.63*(gxC(m,q,p50)-Cv)/Math.max(1e-6,PIO2-m);rr<r?a=m:b=m}return {O:(a+b)/2,C:PC}}

  const P0 = { alt: 0, fio2: 21, VA: 4.2, ex: 0, D: 100, sh: 2, Hb: 15, pH: 7.4, temp: 37, dpg: 100, co: 0, vq: 45 };
  const vqOf = v => v <= 0 ? 0 : v >= 100 ? Infinity : Math.pow(10, -2 + 4 * v / 100);
  let memo = { k: "", R: null };
  const solve = p => { const k = JSON.stringify([p.alt, p.fio2, p.VA, p.ex, p.D, p.sh, p.Hb, p.pH, p.temp, p.dpg, p.co]); if (k !== memo.k) memo = { k, R: gxSolve(p) }; return memo.R; };
  const M = {
    params0: () => Object.assign({}, P0),
    init: () => ({ t: 0 }),
    step(s, p, dt) { s.t += dt; return s; },
    derived(s, p) {
      const R = solve(p), q = p, p50 = R.p50;
      const tEq = (() => { for (const [t, P] of R.prof) if (R.PAO2 - P < 1) return t; return R.tt; })();   // време до изравняване (≤ 1 mmHg)
      const PvCO2 = R.PaCO2 + 6;
      const unit = r => gxUnit(r, R.PIO2, R.Cv, PvCO2, q, p50);
      const apex = unit(3.3), base = unit(0.63), sel = unit(vqOf(p.vq));
      return {
        p50, Patm: R.Patm, PIO2: R.PIO2, PAO2: R.PAO2, PACO2: R.PACO2, PaO2: R.PaO2, PaCO2: R.PaCO2, PvO2: R.Pv, PvCO2,
        Pend: R.Pend, tt: R.tt, tEq, eqFrac: cl(tEq / R.tt, 0, 1),
        SaO2: 100 * R.SaO2, SvO2: 100 * R.SvO2 * (1 - q.co / 100), CaO2: 10 * R.Ca, CvO2: 10 * R.Cv,     // %, mL/L
        DO2: R.DO2, VO2: R.VO2, VCO2: R.VCO2, CO: R.CO, AaG: R.AaG, ext: 100 * (R.Ca - R.Cv) / R.Ca,
        prof: R.prof, apexO2: apex.O, apexCO2: apex.C, baseO2: base.O, baseCO2: base.C, vqR: vqOf(p.vq), unitO2: sel.O, unitCO2: sel.C,
        Hb: q.Hb, co: q.co, sh: q.sh, D: q.D, ex: q.ex, alt: q.alt, fio2: q.fio2, VA: q.VA, pH: q.pH, temp: q.temp, dpg: q.dpg,
        // CO₂ в кръвта (Guyton гл. 41): ≈7 % разтворен, ≈23 % карбамино, ≈70 % HCO₃⁻
        fDis: 7, fCarb: 23, fHCO3: 70
      };
    }
  };
  (window.__M = window.__M || {})[ID] = M;

  if (typeof document === "undefined") return;   // Node: само моделът

  // ---------- браузър: оригиналният изглед (без стария 3D на #gxC) + нова поетапна 3D сцена ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: M.init() };
  function hook() {
    if (!window.SEC3D || !SEC3D[ID] || typeof VIEWS === "undefined" || typeof viewGasX !== "function" || (VIEWS[ID] && VIEWS[ID].__z)) return;
    const view = function (main) {
      viewGasX(main);                                    // без обвивката от resp-renal-3d.js (старата алвеола)
      const cv = document.getElementById("gxC"); if (!cv) return;
      const h = innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460;
      const box = document.createElement("div");
      box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, h) : `<div id="w3${ID}" style="height:${h}px"></div>`;
      const el = box.firstElementChild;
      cv.parentNode.insertBefore(el, cv); cv.style.display = "none";   // 2D схемата остава скрита (изгледът още я ползва)
      const leg = cv.nextElementSibling; if (leg && leg.classList.contains("legend")) leg.style.display = "none";
      const get = () => {
        const R = window.__R3;
        if (R && R.Q) S.p = Object.assign({}, S.p, R.Q, { pre: (document.getElementById("gxPre") || {}).value || "" });
        S.s.t = performance.now() / 1000;
        let d = {}; try { d = M.derived(S.s, S.p); } catch (e) { d = {}; }
        return Object.assign({}, S.s, d, { p: S.p });
      };
      let stop = () => {};
      try { const r = SEC3D[ID].mount(el, get); if (typeof r === "function") stop = r; } catch (e) { console.error(e); }
      (window.__cleanups = window.__cleanups || []).push(() => stop());
    };
    view.__z = 1;
    VIEWS[ID] = view;
    if (location.hash.slice(1) === ID && typeof route === "function") { try { route(); } catch (e) { console.error(e); } }
  }
  hook();
})();
