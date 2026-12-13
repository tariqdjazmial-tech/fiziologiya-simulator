/* ===== shock: Шок и кръвозагуба — модел за 3D и тестове (надгражда js/mod-shock.js) =====
   Моделът е пренесен БУКВАЛНО от js/mod-shock.js (проверен с node срещу Guyton гл. 24, 20, 18, 16 и ATLS 10; design/topics/shock.md §1.6).
   Тук се добавят само: кръвоток по органи (за 3D; Guyton гл. 15, табл. „Blood flow to different organs“), скорости на кървене/вливане,
   фаза на шока, и връзката към 3D (кука sh3D, която старият изглед вече вика). Урокът, тестът, експериментите, речникът и преводът
   остават в js/mod-shock.js. Спецификация за 3D: design/topics/shock/spec.json.
   Време: 1 моделна единица = 1 min; вътрешна стъпка ≤ 0,02 min (при 0,05 барорефлексът осцилира). */
(function () {
  "use strict";
  const ID = "shock";
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  // ---------- модел (копие от js/mod-shock.js, редове „const LP=“ … калибровката; не редактирай поотделно) ----------
const LP=C=>1.094*(2.1*C+0.16*C*C+0.009*C*C*C); // Landis–Pappenheimer, C g/dL → mmHg (28 при 7 g/dL)
const P_={V0:5000,Vu0:4000,C0:143,RVR0:1.4,TPR0:18.6,SV0max:125,R0:-2,kS:2.5,M50:85.7,kB:8,HRi:100,kVu:400,Kf0:6.67,PS0:1.5,L0:2.0,Cint:1000,
  VO2:250,ER:0.7,Dc:7000,Ith:0.15,tI:20,def0:0,UO0:1.0,INS:0.6,DR0:1.6,Rb:100,Ri:100};
function shInit(p){return {t:0,Vp:2750,Vr:2250,Vi:11000,Mp:192.5,Mi:308,sym:1,par:1,Ren:1,Ang:1,Ald:1,ADH:1,Lac:1.0,D:0,Ir:0,
  bled:0,gC:0,gB:0,MAP:93,RAP:0,UOc:0,dead:0,low:0}}
function shFlux(s,p){
  const pre=p.pre||"norm",sept=pre==="sept",ana=pre==="anaph";
  const V=s.Vp+s.Vr,Hct=s.Vr/V,Cp=100*s.Mp/s.Vp,Ci=100*s.Mi/s.Vi;
  const HCO3=Math.max(4,24-0.95*(s.Lac-1)),PaCO2=cl(1.5*HCO3+8,15,40),pH=6.1+Math.log10(HCO3/(0.03*PaCO2));
  const fa=cl(1-2*(7.30-pH),0.35,1);                          // ацидоза: ↓ отговор на катехоламини под pH 7,30
  const Ie=cl(s.Ir,0,1);
  const rV=fa*(1-0.6*Ie), rM=fa*(1-0.7*Ie);
  const E=s.e||p, tone=E.symt/100, symE=tone*s.sym;                       // ефективен еферентен симпатикус
  const vd=E.tpr/100;                                           // съдов тонус
  const leak=cl(E.leak/100+0.6*Ie,0,1);
  // вени
  const Vu=P_.Vu0+700*Math.max(0,1-vd)*(ana?1.4:1)-P_.kVu*cl(symE-1,-1,1.5)*rV-150*Math.log(s.Ang);
  const Cv=P_.C0/(1+0.2*(symE-1)*rV);
  const sx=(V-Vu)/Cv, MSFP=sx>1?sx:Math.exp(sx-1);              // меко отрязване при V<Vu
  const RVR=P_.RVR0*(1+0.1*(symE-1))*Math.pow(vd,0.25)*Math.pow(Hct/0.45,0.3);
  // сърце
  const HR=cl(P_.HRi+30*cl(symE-1,-1,1.8)-28*s.par,30,210);
  const fill=HR<=100?1:Math.max(0.2,1-Math.pow((HR-100)/160,1.5));
  const cf=Math.max(0.05,(E.contr/100)*(1+0.45*(symE-1)*rM)*rM*(1-0.5*Math.max(0,(40-s.MAP)/40)));  // + коронарна хипоперфузия
  const aft=cl(Math.pow(93/Math.max(20,s.MAP),0.3),0.75,1.5);
  const SVm=P_.SV0max*cf*fill*aft, kS=P_.kS/Math.pow(cl(E.contr/100,0.1,1.5),0.7);   // слабото сърце: по-ниска И по-полегата крива
  const CO_h=r=>r<=P_.R0?0:HR*SVm*(1-Math.exp(-(r-P_.R0)/kS))/1000;
  const VR=r=>(MSFP-Math.max(r,P_.R0))/RVR;
  let a=P_.R0,b=40;for(let i=0;i<24;i++){const m=(a+b)/2;if(CO_h(m)-VR(m)>0)b=m;else a=m}
  const RAP=(a+b)/2,CO=CO_h(RAP),SV=CO>0?1000*CO/HR:0;
  const hv=sept?0.4:1;   // сепсис: съдова хипореактивност (NO, K-ATP)
  const TPR=P_.TPR0*vd*(1+0.3*cl(symE-1,-1,1.2)*rV*hv)*Math.pow(s.Ang,0.12*rV*hv)*(1+0.05*Math.log(Math.max(1,s.ADH))*rV*hv)*Math.pow(Hct/0.45,0.4)*(1-0.35*Ie);
  const MAP=CO*TPR+RAP;
  const Ca=1.7/(1+0.5*Math.max(0,symE-1));
  const PP=SV/Ca, SBP=MAP+2/3*PP, DBP=MAP-PP/3;
  // рефлекси (таргети)
  const chem=0.8*cl((80-MAP)/40,0,1)+0.1*Math.max(0,s.Lac-2);
  const cns=1.5*cl((50-MAP)/30,0,1);
  const cp=cl(0.15*(0-RAP),-0.3,0.8);                           // кардиопулмонални (обемни) рецептори
  const cm=1-0.7*Ie;                                            // отказ на вазомоторния център
  const symT=cl((0.2+2.8/(1+Math.exp((MAP-P_.M50)/P_.kB))+chem+cns+cp)*cm,0.05,4);
  const parT=2/(1+Math.exp(-(MAP-93)/6));
  // хормони
  const RenT=cl(Math.exp(0.035*(93-MAP)),0.3,15)*Math.max(0.2,1+0.6*(symE-1));
  const ADHT=(sept?0.35:1)*cl(Math.exp(0.07*Math.max(0,90-MAP)+0.9*Math.max(0,-0.3-RAP)-0.3*Math.max(0,RAP-2)*cl((MAP-80)/10,0,1)),0.2,60);
  const AldT=Math.pow(s.Ang,0.8);
  // бъбрек
  const gfr=cl((MAP-50)/30,0,1)*(1-0.3*cl(symE-1,0,2))*Math.sqrt(cl(CO/4.5,0.2,1));
  const pn=MAP>93?Math.exp(0.03*(MAP-93)):1;
  const UO=P_.UO0*gfr*Math.pow(s.ADH,-0.45)*Math.pow(s.Ald,-0.25)*pn*(1+0.08*Math.max(0,RAP-2)*cl((MAP-85)/8,0,1));
  const thirst=cl(1+0.8*Math.log(s.Ang)+0.4*Math.log(Math.max(1,s.ADH)),0.4,4);
  const drink=(MAP>70&&s.t>360)?P_.DR0*thirst:0;
  // Старлинг
  const Pi=-3+(s.Vi-11000)/(s.Vi<11000?P_.Cint:P_.Cint*8);
  const r=14.3*(1+0.8*(symE-1)*rV)*Math.pow(vd,0.7);
  const Pvn=MSFP+5,Pc=Pvn+(MAP-Pvn)/(1+r);
  const Kf=P_.Kf0*(1+3*leak),sig=1-0.7*leak,PS=P_.PS0*(1+15*leak);
  const pip=LP(Cp),pii=LP(Ci);
  const Jv=Kf*((Pc-Pi)-sig*(pip-pii));                          // mL/min плазма → интерстициум
  const Lym=P_.L0*cl(Math.exp(0.5*(Pi+3)),0.05,20)*(1+0.4*cl(symE-1,0,2));
  const Jp=Math.max(0,Jv)*(1-sig)*Cp/100+PS*(Cp-Ci)/100;        // g/min
  const JpL=Lym*Ci/100;
  // O2
  const Hb=Hct*100/3,CaO2=1.34*Hb*0.97+0.3,DO2=CO*CaO2*10;
  const dem=P_.VO2*(sept?1.3:1),ER=sept?0.35:(ana?0.6:P_.ER);
  const sup=ER*DO2,VO2=sup*dem/Math.pow(Math.pow(sup,4)+Math.pow(dem,4),1/4);
  const def=Math.max(0,dem-VO2-P_.def0);
  // лактат (mmol/min; Vd 30 L)
  const hep=cl(Math.pow(CO/5,0.7),0.1,1.3)*(1-0.5*Ie);
  const Lprod=1.0+0.05*def+0.3*Math.max(0,symE-1.5)*(sept?2:1);
  const Lclr=6*s.Lac/(5+s.Lac)*hep*(sept?0.6:1);
  const RR=cl(14+3*(s.Lac-1)+10*cl(symE-1,0,2)+6*cl((70-MAP)/30,0,1),8,50);
  return {V,Hct,Cp,Ci,pH,HCO3,BE:-(24-HCO3),PaCO2,Ie,symE,Vu,MSFP,RVR,HR,SV,CO,RAP,TPR,MAP,PP,SBP,DBP,SI:HR/Math.max(1,SBP),
    SVm,kS,symT,parT,RenT,ADHT,AldT,UO,thirst,drink,Pi,Pc,Jv,Lym,Jp,JpL,pip,pii,DO2,VO2,dem,def,Lprod,Lclr,RR,ER,sup,leak,cf,fa}}
function shStep(s,p,dt){const pre=p.pre||"norm";
  const ex=(x,xt,tau)=>x+(xt-x)*(1-Math.exp(-dt/tau));
  if(!s.e)s.e={contr:100,tpr:100,symt:100,leak:0};const tr=pre==="sept"?30:pre==="neuro"?0.5:2;
  for(const k of ["contr","tpr","symt","leak"])s.e[k]=ex(s.e[k],p[k],tr);
  const F=shFlux(s,p);if(s.dead)return F;
  s.sym=ex(s.sym,F.symT,0.15);s.par=ex(s.par,F.parT,0.03);
  s.Ren=ex(s.Ren,F.RenT,15);s.Ang=ex(s.Ang,s.Ren,3);s.Ald=ex(s.Ald,F.AldT,40);s.ADH=ex(s.ADH,F.ADHT,8);
  // кръвозагуба и вливания (100 mL/min)
  const bR=Math.min(P_.Rb,Math.max(0,p.loss-s.bled)/dt);
  // Only the part of this step after infusion starts delivers fluid (mL/min).
  const start = pre === "irr" ? 300 : 30;
  const active = Math.max(0, Math.min(dt, s.t + dt - start));
  const delivered = P_.Ri * active;
  const cR = Math.min(delivered, Math.max(0,p.cry-s.gC)) / dt;
  const kR = Math.min(delivered, Math.max(0,p.bld-s.gB)) / dt;
  s.bled+=bR*dt;s.gC+=cR*dt;s.gB+=kR*dt;
  const Vp=s.Vp,Cpm=s.Mp/s.Vp;
  s.Vp+=(-bR*(1-F.Hct)+cR+0.6*kR-F.Jv+F.Lym-F.UO-P_.INS+F.drink)*dt;
  s.Vr+=(-bR*F.Hct+0.4*kR)*dt;
  s.Vi+=(F.Jv-F.Lym)*dt;
  const syn=0.0006*(192.5-s.Mp-0.0*s.Mi)*(1); // черен дроб: τ ≈ 28 h
  s.Mp+=(-bR*(1-F.Hct)*Cpm+0.6*kR*0.06-F.Jp+F.JpL+syn)*dt;
  s.Mi+=(F.Jp-F.JpL)*dt;
  s.Lac=Math.max(0.3,s.Lac+(F.Lprod-F.Lclr)/30*dt);
  const spare=F.sup-F.dem;
  s.D=Math.max(0,s.D+(F.def-s.D/240*cl(spare/F.dem,0,1))*dt);   // „изплащане“ на O₂-дълга само при резервен капацитет
  s.Ir=Math.min(1.2,s.Ir+(Math.max(0,s.D-P_.Dc)/P_.Dc+(s.Ir>P_.Ith?0.5*s.Ir:0))/P_.tI*dt);   // > Ith: автокаталитично (порочен кръг)
  s.MAP=F.MAP;s.RAP=F.RAP;s.UOc+=F.UO*dt;
  s.low=F.MAP<25?s.low+dt:0;if(s.low>5)s.dead=1;
  s.t+=dt;return F}
{const s0=shInit({}),F0=shFlux(s0,{loss:0,cry:0,bld:0,contr:100,tpr:100,symt:100,leak:0});P_.L0=P_.L0*F0.Jv/F0.Lym;const F1=shFlux(s0,{loss:0,cry:0,bld:0,contr:100,tpr:100,symt:100,leak:0});P_.PS0=F1.JpL*100/(F1.Cp-F1.Ci);P_.def0=Math.max(0,F1.dem-F1.VO2);P_.DR0=F1.UO+P_.INS}

  // ---------- кръвоток по органи (mL/min) — за 3D ----------
  // Покой (Guyton гл. 15): мозък 700, коронари 200, бъбреци 1100, спланхникус (черва, черен дроб, далак) 1350, мускули 750, кожа 300, други 600 = 5000.
  // Мозък и сърце: авторегулация (поток ≈ постоянен при MAP 60–150; под 60 пада линейно до 0 при MAP 20).
  // Останалите легла: проводимост G = G0·e^(−k·(symE−1)) за symE > 1 (α1-вазоконстрикция; k: кожа 1,2 > спланхникус 0,9 > бъбрек 0,7 >
  // мускул 0,5 > други 0,3) · (съдов тонус tpr)^−0,7 (дилатация при сепсис/анафилаксия); разпределят остатъка CO − мозък − сърце
  // пропорционално на G (сборът винаги = CO) → „централизация на кръвообращението“.
  const Q0 = { br: 700, cor: 200, kid: 1100, spl: 1350, mus: 750, skin: 300, oth: 600 }, KQ = { kid: 0.7, spl: 0.9, mus: 0.5, skin: 1.2, oth: 0.3 };
  function organs(F, s, p) {
    const E = s.e || p, vd = cl(E.tpr / 100, 0.1, 2), sy = Math.max(0, F.symE - 1), CO = F.CO * 1000;
    const au = cl((F.MAP - 20) / 40, 0, 1);
    const br = Q0.br * au, cor = Q0.cor * au * cl(0.75 + 0.25 * F.HR / 72, 0.5, 1.6);   // коронари: + с честотата (нужда от O₂)
    const g = {}; let sg = 0; for (const k in KQ) { g[k] = Q0[k] * Math.exp(-KQ[k] * sy) * Math.pow(vd, -0.7); sg += g[k]; }
    const rest = Math.max(0, CO - br - cor), o = { Q_br: Math.min(br, CO), Q_cor: Math.min(cor, Math.max(0, CO - br)) };
    for (const k in KQ) o["Q_" + k] = rest * g[k] / sg;
    for (const k in Q0) o["f_" + k] = o["Q_" + k] / Q0[k];                                  // спрямо покой (1 = норма)
    return o;
  }
  const tInfM = p => (p.pre === "irr" ? 300 : 30);
  const M = {
    params0: () => ({ loss: 0, cry: 0, bld: 0, contr: 100, tpr: 100, symt: 100, leak: 0, pre: "norm" }),   // mL, mL, mL, %, %, %, %
    init: p => shInit(p),
    step(s, p, dt) {                                       // dt — моделни минути
      if (s.dead || !(dt > 0)) return s;
      const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
      for (let i = 0; i < n; i++) { shStep(s, p, h); if (s.dead) break; }
      return s;
    },
    derived(s, p) {
      const F = shFlux(s, p), on = s.t >= tInfM(p) && !s.dead;
      const o = Object.assign({}, F, organs(F, s, p));
      o.Q_bleed = !s.dead && p.loss - s.bled > 0.5 ? P_.Rb : 0;                            // mL/min (кървене 100 mL/min, докато не изтече зададеното)
      o.Q_cry = on && p.cry - s.gC > 0.5 ? P_.Ri : 0; o.Q_bld = on && p.bld - s.gB > 0.5 ? P_.Ri : 0;   // mL/min вливане
      o.refill = F.Lym - F.Jv;                                                               // mL/min течност от интерстициума към кръвта (+)
      o.deficit = 100 * (1 - F.V / 5000);                                                    // % от нормалния обем
      o.phase = s.dead ? 4 : s.Ir > 0.15 ? 3 : (s.D > 4000 || s.Lac > 4) ? 2 : (F.symE > 1.15 || o.deficit > 8 || F.MAP < 80) ? 1 : 0;   // 0 норма, 1 компенсиран, 2 прогресивен, 3 необратим, 4 смърт
      o.flush = cl(Math.max((1 - (s.e || p).tpr / 100) * 1.4, (0.9 - F.symE) * 1.0), 0, 1);                                // кожа зачервена/топла: вазодилатация (сепсис, анафилаксия) или загуба на симпатиков тонус (неврогенен)
      o.pallor = cl(1 - Math.exp(-1.2 * Math.max(0, F.symE - 1)) + 0.5 * Math.max(0, 0.3 - F.Hct / 1.5), 0, 1) * (1 - o.flush);   // бледа: α1-вазоконстрикция (+ анемия); неврогенен шок — топла кожа
      return o;
    }
  };
  (window.__M = window.__M || {})[ID] = M;
  if (typeof document === "undefined" || !document.createElement) return;   // в Node спираме тук

  // ---------- 3D: старият изглед (js/mod-shock.js view) вика sh3D(getRaw) → {el, start}; getRaw() = {s, p} на живата симулация ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null };
  Object.assign(window.__EN = window.__EN || {}, { "Шок и кръвозагуба": "Shock and blood loss", "Шок и кръвозагуба — PhysioNova": "Shock and blood loss — PhysioNova" });
  window.sh3D = function (getRaw) {
    if (!(window.SEC3D && SEC3D[ID])) return null;
    const box = document.createElement("div");
    const h = innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460;
    box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, h) : `<div id="w3${ID}" style="height:${h}px"></div>`;
    const el = box.firstElementChild;
    const get = () => { const r = getRaw() || {}; if (r.s) { S.s = r.s; S.p = r.p || S.p; } if (!S.s) S.s = M.init(S.p);
      let d = {}; try { d = M.derived(S.s, S.p); } catch (e) { d = {}; } return Object.assign({}, S.s, d, { p: S.p }); };
    // сценарият „Златният час“ (само ако потребителят не е избрал друг пресет):
    // етап 1 = норма преди раната; етапи 2–6 = кръвозагуба клас III без лечение (пресет h3), хронологично;
    // етап 7 = кръвопреливане 1,5 L от 90-ата min. Всеки етап е прозорец от моделното време [от, до] (min).
    const WIN = [[0, 0], [0, 5], [5, 12], [12, 20], [20, 35], [35, 90], [90, 130]], SPAN = 10;   // ≈10 s реално на етап
    const bldCtl = () => { const c = document.querySelectorAll("#zc1 .ctrl")[2], i = c && c.querySelector("input"); return i && +i.max === 3000 && +i.step === 250 ? i : null; };
    const setBld = v => { const i = bldCtl(); if (i && +i.value !== v) { i.value = v; i.dispatchEvent(new Event("input")); } };
    const pick = (sel, k) => { sel.value = k; sel.dispatchEvent(new Event("change")); };
    const story = () => {
      const g = window.__stg || {}, k = Object.keys(g).find(x => /shock/.test(x) && document.getElementById(x)), st = k && g[k].st, sel = document.getElementById("zPre");
      if (!st || !sel || story.user) return;
      const i = st.i;
      if (i === 0) { if (story.auto && sel.value !== "norm") pick(sel, "norm"); story.auto = 0; story.last = 0; return; }
      if (sel.value === "norm" || (story.auto && sel.value !== "h3")) { story.auto = 1; pick(sel, "h3"); }
      if (sel.value !== "h3" || !S.s) return;
      const [a, b] = WIN[i], t = S.s.t;
      if (t > b + 0.5 && i < (story.last || 0)) { pick(sel, "h3"); story.last = i; return; }    // назад по етапите → отначало и бързо напред
      story.last = i;
      setBld(i === 6 && t >= a - 0.05 ? 1500 : 0);   // кръвта тръгва едва след превъртането до 90-ата min
      if (!story.warpUser) S.s.warp = t < a - 0.05 ? Math.max(2, a - t) : t < b ? (b - a) / SPAN : 0.005;
    };
    const onSel = e => { if (e.isTrusted && e.target && e.target.id === "zPre") story.user = e.target.value !== "norm"; };
    const onClk = e => { const b = e.target && e.target.closest && e.target.closest("button"); if (e.isTrusted && b && /1 s =|Авто|Auto/.test(b.textContent)) story.warpUser = 1; };
    return { el, start() {
      const iv = setInterval(story, 300); document.addEventListener("change", onSel, true); document.addEventListener("click", onClk, true);
      let stop = () => {};
      try { const r = SEC3D[ID].mount(el, get); if (typeof r === "function") stop = r; } catch (e) { console.error(e); }
      return () => { clearInterval(iv); document.removeEventListener("change", onSel, true); document.removeEventListener("click", onClk, true); stop(); };
    } };
  };
})();
