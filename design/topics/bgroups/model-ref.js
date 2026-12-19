// Кръвни групи и хематологични показатели — референтен модел (spec: design/topics/bgroups/spec.json).
// Време: МИНУТИ (остра трансфузионна реакция). Чист JS, без DOM.
// Две части: (1) хематологични показатели от измерените Hb, RBC, Hct (G&H гл. 33);
// (2) антиген–антитяло реакция при трансфузия/ХБН (G&H гл. 36): аглутинация, хемолиза, свободен Hb, билирубин.
// Показатели (G&H гл. 33): MCV = Hct·10/RBC (fL); MCH = Hb·10/RBC (pg); MCHC = Hb·100/Hct (g/dL).
//   Норма: Hb 15 g/dL, RBC 5,0·10¹²/L, Hct 45 % → MCV 90 fL, MCH 30 pg, MCHC 33 g/dL.
//   Класификация: MCV <80 микроцитна, 80–100 нормоцитна, >100 макроцитна.
// Съвместимост (G&H гл. 36): еритроцити — антиген на донора не бива да среща антитяло на реципиента;
//   естествени IgM анти-A/анти-B са налични, щом реципиентът няма съответния антиген. Анти-D (IgG) само след сенсибилизация (p.antiD).
//   Плазма (p.prod=1): антителата на донора срещу антигените на реципиента (AB е универсален донор на плазма; 0⁻ — на еритроцити).
// Реакция (учебна кинетика): mm = титър·(несъответстващи антигени). IgM → комплемент → вътресъдова хемолиза (свободен Hb, ОБН);
//   IgG → извънсъдова (слезка) хемолиза (билирубин, малко свободен Hb). Прогресът prog(0→1) дава хода на острата реакция.
//   Свободен Hb (mg/dL) = (хемолизиран Hb интраваскуларно − капацитет на хаптоглобина)/обем плазма. Билирубин ≈ base + 0,09·хемолизиран Hb (g).
// Учебни приближения: Kiv/Kev/Kag — насищане на хемолиза/аглутинация с титъра; kbili, Hp, Vbl — ориентировъчни (виж spec "uncertain").
(window.__M=window.__M||{})["bgroups"]=(function(){
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sat=(x,K)=>x<=0?0:x/(x+K); // насищане на Michaelis
const M={
 params0:()=>({
  // хематологични показатели (измерени величини)
  Hb:15, RBC:5.0, Hct:45, RDW:13, retic:1.0, WBC:7, PLT:250,
  // трансфузия / реакция
  Vtx:0, titer:128, antiD:0, prod:0,
  dA:0, dB:0, dD:0,   // антигени на донора (0⁻ по подразбиране)
  rA:1, rB:0, rD:1,   // антигени на реципиента (A⁺ по подразбиране)
  // константи
  donorHb:15, Vbl:50, Hp:100,
  Kiv:16, Kev:32, Kag:8, Kaki:400, kbili:0.09, baseBili:0.6, kbase:0.08
 }),
 // натоварване с антитела (без prog)
 _mm(p){
  if(p.prod){ // плазма: анти-A/анти-B на донора срещу антигените на реципиента
   const mmA=(p.dA?0:1)*p.rA, mmB=(p.dB?0:1)*p.rB;
   return {igm:p.titer*(mmA+mmB), igg:0, mmA, mmB, mmRh:0};
  }
  const mmA=p.dA*(p.rA?0:1), mmB=p.dB*(p.rB?0:1), mmRh=p.dD*(p.rD?0:1);
  return {igm:p.titer*(mmA+mmB), igg:p.titer*mmRh*p.antiD, mmA, mmB, mmRh};
 },
 // степен на реакцията (не зависи от prog)
 ext(p){
  const mm=M._mm(p);
  const fIV=sat(mm.igm,p.Kiv), fEV=sat(mm.igg,p.Kev);
  const sum=fIV+fEV, hemoFrac=Math.min(1,sum), ivShare=sum>1e-9?fIV/sum:0;
  const mTx=p.Vtx*p.donorHb/100;            // g прелят/засегнат Hb
  const mHemo=mTx*hemoFrac, mIV=mHemo*ivShare;
  const Vp=p.Vbl*(1-p.Hct/100);             // dL плазма
  const HpCap=p.Hp*Vp;                       // mg Hb, свързан от хаптоглобина
  const fHbMax=Math.max(0,mIV*1000-HpCap)/Vp;
  const aggMax=sat(mm.igm+0.5*mm.igg,p.Kag);
  return {mm,fIV,fEV,hemoFrac,ivShare,mHemo,fHbMax,aggMax};
 },
 derived(s,p){
  const e=M.ext(p), g=clamp(s.prog,0,1);
  const MCV=p.RBC>0?p.Hct*10/p.RBC:0;
  const MCH=p.RBC>0?p.Hb*10/p.RBC:0;
  const MCHC=p.Hct>0?p.Hb*100/p.Hct:0;
  const compABO=(p.prod?((p.dA||!p.rA)&&(p.dB||!p.rB)):((!p.dA||p.rA)&&(!p.dB||p.rB)))?1:0;
  const compRh=(p.prod?true:(!p.dD||p.rD))?1:0;
  const comp=(compABO&&compRh)?1:0;
  const fHb=e.fHbMax*g, bili=p.baseBili+p.kbili*e.mHemo*g;
  return {
   MCV, MCH, MCHC,
   compABO, compRh, comp,
   agg:e.aggMax*g,
   hemoPct:100*e.hemoFrac*g,
   fHb, bili,
   aki:sat(fHb,p.Kaki),
   ivShare:e.ivShare,
   igm:e.mm.igm, igg:e.mm.igg,
   anemClass: MCV<80?-1:(MCV>100?1:0)
  };
 },
 init(p){ return {prog:0}; },
 step(s,p,dt){
  const e=M.ext(p);
  const kr=Math.max(0.1, p.kbase+0.5*e.fIV+0.08*e.fEV);
  return {prog:Math.min(1, s.prog+dt*kr*(1-s.prog))};
 }
};
return M;})();
