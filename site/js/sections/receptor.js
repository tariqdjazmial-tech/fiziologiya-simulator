/* ===== receptor: Сетивни рецептори — рецепторен потенциал и кодиране — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/receptor/spec.json. Източници: Guyton & Hall гл. 47–48.
   Модел: деформация → капсула → Piezo2 → рецепторен потенциал → първи възел → ПД; време в ms; 1 s ≈ 50 ms. */
(function () {
  "use strict";
  const ID = "receptor";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs receptor) ----------
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
// rt: 1 Пачини (PC), 2 Майснер (RA1), 3 Меркел (SA1), 4 Руфини (SA2)
// k: адаптиращ се дял; tad, tlp: ms; roff: off-отговор; gs: относителна плътност на Piezo2; dth (mV), tth (ms): динамичен праг на аферента
const TY={1:{k:1,tad:2,tlp:0.2,roff:0.5,gs:1,dth:3,tth:20},2:{k:1,tad:50,tlp:2,roff:0.5,gs:1,dth:3,tth:20},
 3:{k:0.6,tad:200,tlp:5,roff:0,gs:1,dth:6,tth:30},4:{k:0.3,tad:1000,tlp:8,roff:0,gs:0.5,dth:6,tth:30}};
const M={
TY,
params0:()=>({S:20,rt:3,fv:0,lido:0,myel:100,
 pz:100,ton:100,dur:500,per:1000,ramp:2,
 Ke:0.5,g:4,Erp:70,tRP:0.3,c:0.8,Vr:-70,th0:15,tm:0.5,tref:1,tfr:50,tenv:10,
 Nf:20,smin:0.5,smax:2.6,cv0:50,L:1}),
init(p){return {tm:0,a:0,xl:0,RP:0,env:0,Vn:p.Vr,h:0,ref:0,fr:0,nT:0,nOn:0,nOff:0,cyc:0,ak:[0,0,0,0],xk:[0,0,0,0]}},
ty(p){return TY[cl(Math.round(p.rt),1,4)]},
// дразнител (0–1) в момента t (ms)
stimAt(p,t){const u=t%p.per-p.ton;if(u<0||u>=p.dur)return 0;const A=cl(p.S,0,100)/100;
 return p.fv>0?A*0.5*(1-Math.cos(2*Math.PI*p.fv*u/1000)):A*Math.min(1,u/p.ramp)},
rect(T,x){return Math.max(0,x)+T.roff*Math.max(0,-x)},
po(p,e){return cl(p.pz,0,100)/100*e/(e+p.Ke)},
rpOf(p,Po,gs){const G=p.g*gs*Po;return p.Erp*G/(1+G)},
thr(p){return p.th0/Math.max(1-cl(p.lido,0,100)/100,0.01)},
// стационарна честота (Hz) при надпрагова деполяризация на възела u = Vd − θ (mV)
rate(p,T,u){return u>0?Math.min(500,1000/(p.tref+T.tth*Math.log(1+T.dth/u))):0},
derived(s,p){const T=M.ty(p),D=M.stimAt(p,s.tm),e=M.rect(T,s.xl),Po=M.po(p,e),th=M.thr(p),ph=s.tm%p.per;
 const m=cl(p.myel,0,100)/100,cond=cl((p.myel-20)/50,0,1),fmaxC=p.myel>=20?600*Math.pow((p.myel-20)/80,1.5):0,cv=p.cv0*(0.1+0.9*m);
 // популация: Nf влакна от същия тип с прагове θ·(smin…smax) (лог-равномерно); активно е влакно, чийто праг е под обвивката env
 // на деполяризацията на възела; честота по rate(), ≤ fv при вибрация, ≤ fmaxC; към ЦНС стигат cond·Nf влакна
 const fcap=Math.min(p.fv>0?p.fv:500,fmaxC);let n=0,pop=0;
 for(let i=0;i<p.Nf;i++){const thi=th*p.smin*Math.pow(p.smax/p.smin,i/(p.Nf-1));if(s.env>=thi){n++;pop+=Math.min(M.rate(p,T,s.env-thi),fcap)}}
 const fk=[1,2,3,4].map(k=>{const Tk=TY[k];return M.rate(p,Tk,p.c*M.rpOf(p,M.po(p,M.rect(Tk,s.xk[k-1])),Tk.gs)-th)});
 const fC=Math.min(s.fr,fmaxC);
 return {stim:100*D,on:ph>=p.ton&&ph<p.ton+p.dur?1:0,def:100*s.xl,Po,Vt:p.Vr+s.RP,Vth:Math.min(p.Vr+th,30),
  follow:p.fv>0?fC/p.fv:0,fC,nf:Math.round(n*cond),pop:pop*cond,cv,lat:p.L/cv*1000,ctx:100*(1-Math.exp(-pop*cond/1500)),
  fPC:fk[0],fRA:fk[1],fSA1:fk[2],fSA2:fk[3]}},
step(s,p,dt){const T=M.ty(p),r=t=>1-Math.exp(-dt/t),th=M.thr(p),D=M.stimAt(p,s.tm);
 const tm=s.tm+dt,cyc=Math.floor(tm/p.per),newc=cyc!==s.cyc;
 const a=s.a+(D-s.a)*r(T.tad),xl=s.xl+(D-T.k*s.a-s.xl)*r(T.tlp),e=M.rect(T,xl);
 const ak=s.ak.map((v,i)=>v+(D-v)*r(TY[i+1].tad)),xk=s.xk.map((v,i)=>v+(D-TY[i+1].k*s.ak[i]-v)*r(TY[i+1].tlp));
 const RP=s.RP+(M.rpOf(p,M.po(p,e),T.gs)-s.RP)*r(p.tRP),env=Math.max(p.c*RP,s.env*(1-r(p.tenv)));
 let Vn=s.Vn+(p.Vr+p.c*RP-s.Vn)*r(p.tm),h=s.h*(1-r(T.tth)),ref=Math.max(0,s.ref-dt),fr=s.fr*(1-r(p.tfr)),nT=s.nT,nOn=newc?0:s.nOn,nOff=newc?0:s.nOff;
 if(ref<=0&&Vn-p.Vr>=th+h){nT++;h+=T.dth;ref=p.tref;Vn=p.Vr-5;fr+=1000/p.tfr;const ph=tm%p.per;
  if(ph>=p.ton&&ph<p.ton+p.dur)nOn++;else if(ph>=p.ton+p.dur)nOff++}
 return {tm,a,xl,RP,env,Vn,h,ref,fr,nT,nOn,nOff,cyc,ak,xk}}};

  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { na: "#f76707", ca: "#74c0fc", k: "#7950f2", ap: "#1c7ed6", s1: "#e03131", grey: "#868e96", pc: "#8b9bb4", ms: "#c2566b", mk: "#9c36b5", rf: "#4c6ef5", skin: "#c0705a", pz: "#e8590c" };

  // ---------- СЪСТОЯНИЕ ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  let PZ = 100;                                   // Piezo2 не е плъзгач: събитието pzb го изключва, всеки пресет го връща
  const KEYS = ["S", "rt", "fv", "lido", "myel"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); o.pz = PZ; return o; };
  const PRE = {
    norm: { n: L("Здрав пръст: лек допир", "Healthy finger: light touch"), set: { S: 20, rt: 3, fv: 0, lido: 0, myel: 100 }, info: L("Меркел, 20 %: RP ≈28 mV, ≈55 ПД/s, 13 от 20 влакна; ≈20 ms до гръбначния мозък.", "Merkel, 20 %: RP ≈28 mV, ≈55 APs/s, 13 of 20 fibers; ≈20 ms to the spinal cord.") },
    strong: { n: L("Силен натиск", "Strong pressure"), set: { S: 90, rt: 3, fv: 0, lido: 0, myel: 100 }, info: L("Меркел, 90 %: RP ≈46 mV (насищане), ≈130 ПД/s, 19 от 20 влакна.", "Merkel, 90 %: RP ≈46 mV (saturation), ≈130 APs/s, 19 of 20 fibers.") },
    vib: { n: L("Вибрация (Пачини)", "Vibration (Pacinian)"), set: { S: 60, rt: 1, fv: 250, lido: 0, myel: 100 }, info: L("Пачини, 60 %, 250 Hz: ≈1 ПД на цикъл. Меркел губи синхрона.", "Pacinian, 60 %, 250 Hz: ≈1 AP per cycle. Merkel loses locking.") },
    lido: { n: L("Локална анестезия (лидокаин)", "Local anesthesia (lidocaine)"), set: { S: 20, rt: 3, fv: 0, lido: 95, myel: 100 }, info: L("Лидокаин 95 %: RP ≈28 mV остава, но ПД няма.", "Lidocaine 95 %: RP ≈28 mV remains, but no APs.") },
    neuro: { n: L("Невропатия / демиелинизация", "Neuropathy / demyelination"), set: { S: 60, rt: 1, fv: 128, lido: 0, myel: 35 }, info: L("Пачини, 128 Hz, миелин 35 %: ≈200 ПД/s на рецептора, ≈49/s към ЦНС; ≈21 m/s.", "Pacinian, 128 Hz, myelin 35 %: ≈200 APs/s at the receptor, ≈49/s to the CNS; ≈21 m/s.") }
  };
  const EV = { pzb: { l: L("Изключи Piezo2", "Switch off Piezo2"), f: () => { PZ = 0; S.p.pz = 0; } } };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "S", label: L("Сила на натиска", "Pressure strength"), min: 0, max: 100, step: 1, value: 20, unit: "%", hint: L("лек допир ≈20 %, силен ≈90 %", "light touch ≈20 %, strong ≈90 %") },
    { k: "rt", label: L("Тип рецептор: 1 Пачини · 2 Майснер · 3 Меркел · 4 Руфини", "Receptor type: 1 Pacinian · 2 Meissner · 3 Merkel · 4 Ruffini"), min: 1, max: 4, step: 1, value: 3, hint: L("бързо → бавно адаптиращ се", "fast → slowly adapting") },
    { k: "fv", label: L("Честота на вибрацията", "Vibration frequency"), min: 0, max: 400, step: 2, value: 0, unit: "Hz", hint: L("0 = постоянен натиск", "0 = steady pressure") },
    { k: "lido", label: L("Лидокаин (блок на Nav)", "Lidocaine (Nav block)"), min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("прагът на възела расте", "node threshold rises") },
    { k: "myel", label: L("Миелин", "Myelin"), min: 10, max: 100, step: 5, value: 100, unit: "%", hint: L("100 = здраво Aβ влакно", "100 = healthy Aβ fiber") }
  ];
  const TX = {
    stim: L("Дразнител и деформация, %", "Stimulus and deformation, %"), rp: L("Рецепторен потенциал, mV", "Receptor potential, mV"), vn: L("Първи възел на Ранвие, mV", "First node of Ranvier, mV"),
    last: L("последните 200 ms", "last 200 ms"), thr: L("праг", "threshold"), fs: L("ПД: честота — сила (log)", "AP rate vs strength (log)"),
    fib: L("Влакна: активни", "Fibers: active"), cns: L("към ЦНС", "to CNS"), ty: L("Оценка на честотата, Hz", "Rate estimate, Hz"),
    pc: L("Пачини", "Pacinian"), ms: L("Майснер", "Meissner"), mk: L("Меркел", "Merkel"), rf: L("Руфини", "Ruffini"),
    st: L("дразнител", "stimulus"), df: L("деформация", "deformation"), ap: L("ПД", "AP"), low: L("нисък праг", "low threshold"), high: L("висок праг", "high threshold"),
    hz: L("Hz", "Hz"), time: L("време, ms", "time, ms"), fh: L("Hz · влакна ×10", "Hz · fibers ×10"), mv: L("mV", "mV"), now: L("сега", "now")
  };
  const NAMES = [TX.pc, TX.ms, TX.mk, TX.rf], COLS = [C.pc, C.ms, C.mk, C.rf];
  // буфер за следата на canvas (последните 200 ms)
  const WIN = 200; let B = { t: [], xl: [], rp: [], vn: [] }, SP = [], lastB = -1, lastNT = 0, recNT = 0;
  const resetB = () => { B = { t: [], xl: [], rp: [], vn: [] }; SP = []; lastB = -1; lastNT = 0; recNT = 0; };
  function push(s) {
    if (s.nT > lastNT) SP.push(s.tm);
    lastNT = s.nT;
    if (lastB < 0 || s.tm - lastB >= 0.2) { lastB = s.tm; B.t.push(s.tm); B.xl.push(s.xl); B.rp.push(s.RP); B.vn.push(s.Vn);
      while (B.t.length && B.t[0] < s.tm - WIN - 5) { B.t.shift(); B.xl.shift(); B.rp.shift(); B.vn.shift(); } }
    while (SP.length && SP[0] < s.tm - WIN - 5) SP.shift();
  }
  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), Ty = M.ty(P), th = M.thr(P), F = "Commissioner, sans-serif", rt = Math.round(P.rt) - 1;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 400);
    g.textBaseline = "alphabetic";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const X0 = 44, XW = 360, t0 = s.tm - WIN, X = tt => X0 + (tt - t0) / WIN * XW;
    const panel = (y, h, title, lo, hi, ticks, unit) => {
      g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(X0, y, XW, h); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(X0, y, XW, h);
      txt(T_(title), X0, y - 6, 12, "rgba(255,255,255,.92)", 600);
      ticks.forEach(v => { const yy = y + h - (v - lo) / (hi - lo) * h; g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(X0, yy, XW, 1); txt(f(v, 0), X0 - 5, yy + 4, 10.5, "rgba(255,255,255,.6)", 400, "right"); });
      return v => y + h - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo) * h; };
    const line = (arr, ys, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); let st = false;
      for (let i = 0; i < B.t.length; i++) { const x = X(B.t[i]); if (x < X0) continue; const y = ys(arr[i]); if (!st) { g.moveTo(x, y); st = true; } else g.lineTo(x, y); } g.stroke(); };
    // 1) дразнител и деформация
    const y1 = panel(32, 78, TX.stim, -20, 100, [0, 50, 100]);
    g.fillStyle = "rgba(134,142,150,.4)"; g.beginPath(); g.moveTo(X0, y1(0));
    for (let x = 0; x <= XW; x += 1) g.lineTo(X0 + x, y1(100 * M.stimAt(P, t0 + x / XW * WIN))); g.lineTo(X0 + XW, y1(0)); g.closePath(); g.fill();
    line(B.xl.map(v => 100 * v), y1, C.pc, 2);
    txt(T_(TX.st), X0 + 6, 46, 10.5, "rgba(255,255,255,.7)"); txt(T_(TX.df), X0 + 70, 46, 10.5, C.pc, 600);
    // 2) рецепторен потенциал
    const y2 = panel(146, 84, TX.rp, 0, 80, [0, 20, 40, 60]);
    const thRP = th / P.c; g.strokeStyle = "rgba(255,255,255,.5)"; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(X0, y2(thRP)); g.lineTo(X0 + XW, y2(thRP)); g.stroke(); g.setLineDash([]);
    txt(T_(TX.thr) + " " + f(thRP, 0), X0 + XW - 4, y2(thRP) - 4, 10.5, "rgba(255,255,255,.7)", 400, "right");
    g.globalAlpha = .18; g.fillStyle = C.na; g.beginPath(); g.moveTo(X0, y2(0)); B.t.forEach((tt, i) => { if (X(tt) >= X0) g.lineTo(X(tt), y2(B.rp[i])); }); g.lineTo(X0 + XW, y2(0)); g.closePath(); g.fill(); g.globalAlpha = 1;
    line(B.rp, y2, C.na, 2.4);
    txt(f(s.RP, 0) + " mV", X0 + XW - 4, 160, 12, C.na, 700, "right");
    // 3) първи възел: Vn и ПД
    const y3 = panel(262, 96, TX.vn, -80, 40, [-80, -40, 0, 40]);
    const vth = Math.min(P.Vr + th, 30); g.strokeStyle = "rgba(255,255,255,.5)"; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(X0, y3(vth)); g.lineTo(X0 + XW, y3(vth)); g.stroke(); g.setLineDash([]);
    txt(T_(TX.thr) + " " + f(vth, 0), X0 + XW - 4, y3(vth) - 4, 10.5, "rgba(255,255,255,.7)", 400, "right");
    line(B.vn, y3, C.k, 1.6);
    g.strokeStyle = C.ap; g.lineWidth = 2; g.beginPath(); SP.forEach(ts => { const x = X(ts); if (x >= X0 && x <= X0 + XW) { g.moveTo(x, y3(-65)); g.lineTo(x, y3(30)); } }); g.stroke();
    txt(T_(TX.ap) + " " + f(d.fC, 0) + " Hz", X0 + 6, 276, 12, C.ap, 700);
    txt(T_(TX.last), X0 + XW / 2, 376, 10.5, "rgba(255,255,255,.55)", 400, "center"); txt(T_(TX.now), X0 + XW, 376, 10.5, "rgba(255,255,255,.55)", 400, "right");
    // --- вдясно: честота — сила (Вебер–Фехнер) ---
    const RX = 446, RW = 180;
    txt(T_(TX.fs), RX, 26, 12, "rgba(255,255,255,.92)", 600);
    const ax0 = RX + 30, aw = RW - 34, ay0 = 126, ah = 78, pts = [];
    let fmax = 60; for (let i = 0; i <= 30; i++) { const S_ = Math.pow(10, i / 15), D = S_ / 100, fq = M.rate(P, Ty, P.c * M.rpOf(P, M.po(P, M.rect(Ty, D)), Ty.gs) - th); pts.push([S_, fq]); fmax = Math.max(fmax, fq); }
    fmax = Math.ceil(fmax / 50) * 50;
    const fx = S_ => ax0 + Math.log10(Math.max(1, S_)) / 2 * aw, fy = v => ay0 - Math.min(fmax, v) / fmax * ah;
    g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(ax0, ay0 - ah, aw, ah); g.strokeStyle = "rgba(255,255,255,.2)"; g.strokeRect(ax0, ay0 - ah, aw, ah);
    [1, 10, 100].forEach(v => { g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(fx(v), ay0 - ah, 1, ah); txt(String(v), fx(v), ay0 + 12, 10.5, "rgba(255,255,255,.6)", 400, v === 1 ? "left" : v === 100 ? "right" : "center"); });
    [0, fmax / 2, fmax].forEach(v => txt(f(v, 0), ax0 - 4, fy(v) + 4, 10.5, "rgba(255,255,255,.6)", 400, "right"));
    g.strokeStyle = COLS[rt]; g.lineWidth = 2.2; g.beginPath(); pts.forEach((q, i) => { if (i) g.lineTo(fx(q[0]), fy(q[1])); else g.moveTo(fx(q[0]), fy(q[1])); }); g.stroke();
    const fcur = [d.fPC, d.fRA, d.fSA1, d.fSA2][rt], xc = fx(Math.max(1, P.S));
    g.fillStyle = "#fff"; g.beginPath(); g.arc(xc, fy(fcur), 5, 0, 7); g.fill(); g.strokeStyle = C.ap; g.lineWidth = 2; g.stroke();
    txt("% / Hz", ax0 + aw, ay0 - ah - 4, 10, "rgba(255,255,255,.5)", 400, "right");
    // --- популация: 20 влакна ---
    const py = 178; txt(T_(TX.fib) + " " + (function () { let n = 0; for (let i = 0; i < P.Nf; i++) if (s.env >= th * P.smin * Math.pow(P.smax / P.smin, i / (P.Nf - 1))) n++; return n; })() + " · " + T_(TX.cns) + " " + d.nf, RX, py + 12, 12, "rgba(255,255,255,.92)", 600);
    const cw = RW / P.Nf;
    for (let i = 0; i < P.Nf; i++) { const thi = th * P.smin * Math.pow(P.smax / P.smin, i / (P.Nf - 1)), on = s.env >= thi, x = RX + i * cw;
      g.fillStyle = on ? C.ap : "rgba(255,255,255,.12)"; g.fillRect(x + 1, py + 24, cw - 2, 34); if (on && i >= d.nf) { g.strokeStyle = "#16181c"; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 1, py + 24); g.lineTo(x + cw - 1, py + 58); g.stroke(); } }
    txt(T_(TX.low), RX, py + 72, 10.5, "rgba(255,255,255,.55)"); txt(T_(TX.high), RX + RW, py + 72, 10.5, "rgba(255,255,255,.55)", 400, "right");
    // --- 4 типа механорецептори ---
    const qy = 278; txt(T_(TX.ty), RX, qy, 12, "rgba(255,255,255,.92)", 600);
    const vals = [d.fPC, d.fRA, d.fSA1, d.fSA2], vmax = Math.max(100, Math.ceil(Math.max(...vals) / 50) * 50);
    vals.forEach((v, i) => { const y = qy + 12 + i * 21, sel = i === rt, bx = RX + 62, bw = RW - 100;
      txt(T_(NAMES[i]), RX, y + 13, 11.5, sel ? "#fff" : "rgba(255,255,255,.7)", sel ? 700 : 400);
      g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(bx, y + 2, bw, 14); g.fillStyle = COLS[i]; g.globalAlpha = sel ? 1 : .6; g.fillRect(bx, y + 2, Math.max(v > 0 ? 1 : 0, v / vmax * bw), 14); g.globalAlpha = 1;
      if (sel) { g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.strokeRect(bx - .5, y + 1.5, bw + 1, 15); }
      txt(f(v, 0), RX + RW, y + 14, 11.5, "rgba(255,255,255,.9)", 600, "right"); });
  }
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    return [[L("Дразнител", "Stimulus"), f(d.stim, 0) + " %"], [L("Деформация на окончанието", "Ending deformation"), f(d.def, 0) + " %"], [L("Отворени Piezo2", "Open Piezo2"), f(d.Po * 100, 0) + " %"],
      [L("Рецепторен потенциал", "Receptor potential"), f(s.RP, 0) + " mV"], [L("Праг на възела", "Node threshold"), f(d.Vth, 0) + " mV"], [L("ПД към ЦНС", "APs to CNS"), f(d.fC, 0) + " Hz"],
      [L("Активни влакна", "Active fibers"), d.nf + " / " + P.Nf], [L("Скорост на провеждане", "Conduction velocity"), f(d.cv, 0) + " m/s"], [L("Латентност до гръбначния мозък", "Latency to spinal cord"), f(d.lat, 0) + " ms"],
      [L("Активност на S1", "S1 activity"), f(d.ctx, 0) + " %"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, s = S.s, d = M.derived(s, P), th = M.thr(P);
    if (PZ === 0) return T_(L("Piezo2 е блокиран: натискът не отваря каналите, няма рецепторен потенциал и няма ПД — както при мутации на PIEZO2 (загуба на допир и проприоцепция).", "Piezo2 is blocked: pressure does not open the channels, so there is no receptor potential and no APs — as in PIEZO2 mutations (loss of touch and proprioception)."));
    if (!d.on && s.RP < 1) return T_(L("Пауза между натисковете. Дразнителят се връща всяка секунда модел-време; гледай как започва и свършва отговорът.", "Pause between pressures. The stimulus repeats every model second; watch the response start and end."));
    if (s.env > 3 && s.RP * P.c < th * 0.95 && d.fC < 1) return T_(L("Рецепторният потенциал е под прага на възела: степенуван сигнал има, но ПД няма. Лидокаинът вдига прага, а не пречи на рецептора.", "The receptor potential is below the node threshold: a graded signal exists but there are no APs. Lidocaine raises the threshold and does not affect the receptor."));
    if (P.myel < 60) return T_(L("Демиелинизацията забавя провеждането и реже честотата към ЦНС: част от ПД не стигат, мозъкът получава обеднен код.", "Demyelination slows conduction and cuts the rate reaching the CNS: some APs are lost and the brain receives a poorer code."));
    if (P.fv > 0) return T_(L("Вибрация: Пачини следва честотата ПД за всеки цикъл, а Меркел се адаптира и губи синхрона.", "Vibration: the Pacinian corpuscle fires once per cycle, while Merkel adapts and loses locking."));
    return T_(L("Рецепторният потенциал е степенуван (по-силен натиск → по-голям RP), а ПД са „всичко или нищо“. Силата се кодира с честотата и броя на активните влакна.", "The receptor potential is graded (stronger pressure → larger RP), while APs are all-or-none. Strength is coded by rate and by the number of active fibers."));
  }
  const win = h => { const T = h.length ? h[h.length - 1][0] : 0; return [Math.max(0, T - WIN), Math.max(WIN, T)]; };
  const plots = [
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: -80, ymax: 70, xlabel: T_(TX.time), ylabel: T_(L("RP и Vn, mV", "RP and Vn, mV")),
        series: [{ x, y: h.map(a => a[1]), color: C.na, width: 2.2 }, { x, y: h.map(a => a[2]), color: C.k, width: 1.6 }], hlines: [{ y: Math.min(S.p.Vr + M.thr(S.p), 30), color: C.grey, label: T_(TX.thr) }] }; } },
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0, ymax: Math.max(100, Math.ceil(Math.max(...h.map(a => a[3]), ...h.map(a => a[4] * 10)) / 50) * 50), xlabel: T_(TX.time), ylabel: T_(TX.fh),
        series: [{ x, y: h.map(a => a[3]), color: C.ap, width: 2.2 }, { x, y: h.map(a => a[4] * 10), color: C.s1, width: 1.8, dash: [5, 3] }] }; } }
  ];
  /*GEN:BEGIN*/
const tests=[
 {q:L("Кой канал превръща лекия допир в рецепторен потенциал?","Which channel turns light touch into a receptor potential?"),
  opts:["TRPV1","Nav1.7","Piezo2","ENaC"],a:2,lvl:"R",stg:4,
  why:[L("TRPV1 се отваря от топлина и капсаицин, не от допир.","TRPV1 opens with heat and capsaicin, not touch."),
   L("Nav1.7 е волтаж-зависим канал за ПД, не механосензор.","Nav1.7 is a voltage-gated AP channel, not a mechanosensor."),
   L("Вярно: без механочувствителния Piezo2 финият допир почти изчезва.","Correct: without mechanosensitive Piezo2 fine touch nearly disappears."),
   L("ENaC е епителен канал и не е сензорът за допир при бозайниците.","ENaC is an epithelial channel, not the mammalian touch sensor.")],
  expl:"Coste 2010; Ranade 2014; Chesler 2016."},
 {q:L("Кой рецептор отчита вибрация 30–800 Hz?","Which receptor detects 30–800 Hz vibration?"),
  opts:[L("Телцето на Пачини","Pacinian corpuscle"),L("Дискът на Меркел","Merkel disc"),L("Окончанието на Руфини","Ruffini ending"),L("Свободното окончание","Free ending")],a:0,lvl:"R",stg:3,
  why:[L("Вярно: адаптира се за милисекунди и следва бързите деформации.","Correct: it adapts within milliseconds and follows fast deformation."),
   L("Меркел се адаптира бавно и отчита постоянен натиск и форма.","Merkel adapts slowly and reports steady pressure and shape."),
   L("Руфини отчита продължително разтягане на кожата.","Ruffini reports sustained skin stretch."),
   L("Свободните окончания носят болка, температура и груб допир.","Free endings carry pain, temperature and crude touch.")],
  expl:L("G&H гл. 48.","G&H ch. 48.")},
 {q:L("С какво рецепторният потенциал се различава от ПД?","How does the receptor potential differ from an AP?"),
  opts:[L("Има праг и е „всичко или нищо“","It has a threshold and is all-or-none"),L("Винаги е ≈100 mV","It is always ≈100 mV"),L("Провежда се без затихване","It is conducted without decrement"),L("Степенуван е и затихва с разстоянието","It is graded and decays with distance")],a:3,lvl:"R",stg:4,
  why:[L("Това описва ПД, не рецепторния потенциал.","That describes the AP, not the receptor potential."),
   L("Зависи от силата: 3 % → ≈7 mV, 90 % → ≈46 mV.","It depends on strength: 3 % → ≈7 mV, 90 % → ≈46 mV."),
   L("Той е електротоничен и без Nav отслабва по пътя.","It is electrotonic and fades without Nav."),
   L("Вярно: по-силният дразнител дава по-голяма, но локална деполяризация.","Correct: a stronger stimulus gives a larger but local depolarization.")],
  expl:L("G&H гл. 47.","G&H ch. 47.")},
 {q:L("Натискът върху Меркел се удвоява (20 → 40 %). Какво се променя в аксона?","Pressure on a Merkel disc doubles (20 → 40 %). What changes in the axon?"),
  opts:[L("Амплитудата на ПД","AP amplitude"),L("Честотата: ≈55 → ≈100 Hz","Rate: ≈55 → ≈100 Hz"),L("Скоростта на провеждане","Conduction velocity"),L("Продължителността на ПД","AP duration")],a:1,lvl:"U",stg:5,
  why:[L("ПД е „всичко или нищо“ и амплитудата му е постоянна.","The AP is all-or-none and its amplitude is constant."),
   L("Вярно: по-големият RP (≈28 → ≈37 mV) по-бързо връща възела до прага.","Correct: the larger RP (≈28 → ≈37 mV) brings the node to threshold sooner."),
   L("Скоростта зависи от диаметъра и миелина, не от натиска.","Velocity depends on diameter and myelin, not pressure."),
   L("ПД трае ≈1 ms при всяка сила — определят го Nav и Kv.","An AP lasts ≈1 ms at any strength — set by Nav and Kv.")],
  expl:L("G&H фиг. 47-3.","G&H Fig. 47-3.")},
 {q:L("Защо при силен натиск RP расте все по-малко (40 % → ≈37, 90 % → ≈46 mV)?","Why does RP grow less and less with strong pressure (40 % → ≈37, 90 % → ≈46 mV)?"),
  opts:[L("Piezo2 са почти всички отворени и Vm наближава Erev ≈ 0 mV","Nearly all Piezo2 are open and Vm nears Erev ≈ 0 mV"),L("Na⁺ в окончанието се изчерпва","Na⁺ in the ending runs out"),L("Капсулата се скъсва","The capsule ruptures"),L("Nav в окончанието се инактивират","Nav in the ending inactivates")],a:0,lvl:"U",stg:4,
  why:[L("Вярно: проводимостта се насища — кривата е почти логаритмична.","Correct: conductance saturates — the curve is nearly logarithmic."),
   L("Na⁺ почти не се променя за секунда; помпата пази градиента.","Na⁺ barely changes in a second; the pump keeps the gradient."),
   L("Капсулата е еластична и не се уврежда от натиск.","The capsule is elastic and not damaged by pressure."),
   L("RP не зависи от Nav — остава и при лидокаин.","RP does not depend on Nav — it stays with lidocaine.")],
  expl:L("G&H фиг. 47-5; Вебер–Фехнер.","G&H Fig. 47-5; Weber–Fechner.")},
 {q:L("Защо телцето на Пачини мълчи при постоянен натиск?","Why is the Pacinian corpuscle silent under steady pressure?"),
  opts:[L("Медиаторът в синапса се изчерпва","Synaptic transmitter runs out"),L("Cl⁻ хиперполяризира окончанието","Cl⁻ hyperpolarizes the ending"),L("Течността между ламелите се преразпределя и деформацията изчезва","Fluid between the lamellae redistributes and the deformation vanishes"),L("Piezo2 се разграждат","Piezo2 is degraded")],a:2,lvl:"U",stg:3,
  why:[L("Между капсулата и окончанието няма синапс.","There is no synapse between capsule and ending."),
   L("Адаптацията не се дължи на Cl⁻ ток.","Adaptation is not due to a Cl⁻ current."),
   L("Вярно: ламелите предават само промяната; после се добавя акомодация на Nav.","Correct: the lamellae pass only the change; Nav accommodation adds later."),
   L("Каналите остават, но вече не са опънати.","The channels remain but are no longer stretched.")],
  expl:L("G&H гл. 47; Loewenstein & Mendelson 1965.","G&H ch. 47; Loewenstein & Mendelson 1965.")},
 {q:L("Освен по честотата, как ЦНС различава 20 % от 90 % натиск?","Besides rate, how does the CNS tell 20 % from 90 % pressure?"),
  opts:[L("По амплитудата на ПД","By AP amplitude"),L("По броя активни влакна: ≈13 → ≈19 от 20","By the number of active fibers: ≈13 → ≈19 of 20"),L("По скоростта на провеждане","By conduction velocity"),L("По медиатора","By the transmitter")],a:1,lvl:"U",stg:6,
  why:[L("Амплитудата на ПД е постоянна.","AP amplitude is constant."),
   L("Вярно: силният натиск включва и високопраговите рецептори.","Correct: strong pressure also recruits high-threshold receptors."),
   L("Скоростта е свойство на влакното, не на дразнителя.","Velocity is a fiber property, not a stimulus property."),
   L("Медиаторът е един и същ при всяка сила.","The transmitter is the same at any strength.")],
  expl:L("G&H гл. 47.","G&H ch. 47.")},
 {q:L("Преди шев на пръста е инфилтриран лидокаин. Какво става при натиск 20 %?","Lidocaine is infiltrated before suturing a finger. What happens with 20 % pressure?"),
  opts:[L("RP ≈28 mV има, ПД няма — Nav са блокирани","RP ≈28 mV is present, no APs — Nav is blocked"),L("Няма RP — Piezo2 са блокирани","No RP — Piezo2 is blocked"),L("Има ПД с по-малка амплитуда","APs of smaller amplitude"),L("Блокира се само болката","Only pain is blocked")],a:0,lvl:"A",stg:5,
  why:[L("Вярно: лидокаинът запушва Nav, а трансдукцията е запазена.","Correct: lidocaine plugs Nav while transduction is spared."),
   L("Лидокаинът не действа на Piezo2.","Lidocaine does not act on Piezo2."),
   L("ПД е „всичко или нищо“ — пълен или никакъв.","An AP is all-or-none — full or absent."),
   L("Болката изчезва първа, но достатъчна доза блокира и Aβ.","Pain goes first, but an adequate dose blocks Aβ too.")],
  expl:L("Пресет „Локална анестезия“.","'Local anesthesia' preset.")},
 {q:L("Диабетик не усеща камертон 128 Hz на палеца, а монофиламента — да. Защо?","A diabetic cannot feel a 128 Hz tuning fork on the big toe but feels the monofilament. Why?"),
  opts:[L("Piezo2 са изчезнали","Piezo2 has vanished"),L("Кората не обработва вибрация","The cortex cannot process vibration"),L("Демиелинизираните Aβ влакна не провеждат високи честоти (≈49 Hz)","Demyelinated Aβ fibers cannot conduct high rates (≈49 Hz)"),L("Ноцицепторите потискат допира","Nociceptors suppress touch")],a:2,lvl:"A",stg:7,
  why:[L("Рецепторният потенциал в модела остава.","The receptor potential in the model remains."),
   L("S1 е здрава — сигналът не стига до нея.","S1 is intact — the signal does not reach it."),
   L("Вярно: скоростта пада (≈21 m/s) и бързите серии ПД се прекъсват.","Correct: velocity falls (≈21 m/s) and fast AP trains break up."),
   L("Болката не обяснява загубата на вибрация.","Pain does not explain vibration loss.")],
  expl:L("Пресет „Невропатия“.","'Neuropathy' preset.")},
 {q:L("Два върха се различават на 2 mm на пръста, а на гърба — едва на 40 mm. Защо?","Two tips are told apart at 2 mm on a fingertip but only at 40 mm on the back. Why?"),
  opts:[L("Кожата на гърба е дебела и Piezo2 не се отваря","Back skin is thick and Piezo2 does not open"),L("На гърба няма механорецептори","The back has no mechanoreceptors"),L("Пръстът има повече ноцицептори","The finger has more nociceptors"),L("На пръста рецепторите са гъсти, полетата малки, а S1 — голяма","Finger receptors are dense, fields small and S1 area large")],a:3,lvl:"A",stg:1,
  why:[L("Рецепторите на гърба работят; различна е гъстотата им.","Back receptors work; their density differs."),
   L("Има, но с големи рецептивни полета.","They exist, but with large receptive fields."),
   L("Ноцицепторите не участват в теста.","Nociceptors play no part in the test."),
   L("Вярно: G&H — 1–2 mm на пръстите, 30–70 mm на гърба.","Correct: G&H — 1–2 mm on fingertips, 30–70 mm on the back.")],
  expl:L("G&H гл. 48.","G&H ch. 48.")},
 {q:L("Ризата се усеща секунди след обличането, после не; при движение — пак. Кои рецептори?","A shirt is felt for seconds after dressing, then not; on moving, again. Which receptors?"),
  opts:[L("Ноцицепторите","Nociceptors"),L("Бързоадаптиращите се: Майснер, космени, Пачини","Rapidly adapting: Meissner, hair, Pacinian"),L("Меркел, който губи Piezo2","Merkel losing Piezo2"),L("Кората спира сигналите","The cortex stops signals")],a:1,lvl:"A",stg:2,
  why:[L("Ноцицепторите почти не се адаптират.","Nociceptors barely adapt."),
   L("Вярно: фазовите рецептори отчитат промяна и мълчат при постоянен натиск.","Correct: phasic receptors report change and are silent under steady pressure."),
   L("Piezo2 не изчезват; Меркел стреля по-слабо.","Piezo2 does not vanish; Merkel fires more weakly."),
   L("Сигналите стигат; вниманието ги пренебрегва.","Signals arrive; attention ignores them.")],
  expl:L("G&H гл. 47.","G&H ch. 47.")},
 {q:L("Пациентка без PIEZO2 не усеща вибрация и лек допир и залита на тъмно. Какво показва моделът?","A patient lacking PIEZO2 cannot feel vibration or light touch and sways in the dark. What does the model show?"),
  opts:[L("Няма RP и няма ПД, макар Nav да са здрави","No RP and no APs, although Nav is intact"),L("RP има, ПД няма","RP present, no APs"),L("По-чести ПД","More frequent APs"),L("Изчезва само болката","Only pain is lost")],a:0,lvl:"A",stg:4,
  why:[L("Вярно: деформацията не отваря канали — RP = 0 mV.","Correct: deformation opens no channels — RP = 0 mV."),
   L("Това е картината при лидокаин.","That is the lidocaine picture."),
   L("Без трансдуктор влакното мълчи.","Without a transducer the fiber is silent."),
   L("Болката ползва други канали и е запазена.","Pain uses other channels and is preserved.")],
  expl:"Chesler 2016."},
];
const EXP=[
 {q:L("Натискът (Меркел) се удвоява 20 → 40 %. Какво става?","Pressure (Merkel) doubles 20 → 40 %. What happens?"),
  opts:[L("RP ≈28 → ≈37 mV; ≈55 → ≈100 ПД/s; влакна 13 → 16","RP ≈28 → ≈37 mV; ≈55 → ≈100 APs/s; fibers 13 → 16"),L("амплитудата на ПД се удвоява","AP amplitude doubles"),L("нищо","nothing")],a:0,set:{"pre": "norm", "sl": {"S": 40}},
  expl:L("Степенуван RP → честотен и популационен код.","Graded RP → rate and population code.")},
 {q:L("Пачини при постоянен натиск 40 %: кога има ПД?","Pacinian under steady 40 % pressure: when are there APs?"),
  opts:[L("през цялото време","all the time"),L("при натискане (≈3) и отпускане (≈2)","on pressing (≈3) and release (≈2)"),L("само след края","only after the end")],a:1,set:{"pre": "norm", "sl": {"rt": 1, "S": 40}},
  expl:L("Ламелите предават само промяната.","The lamellae pass only the change.")},
 {q:L("Вибрация 250 Hz: смени Пачини с Меркел.","Vibration 250 Hz: switch Pacinian to Merkel."),
  opts:[L("и двата следват цикъла","both follow the cycle"),L("Пачини ≈1 ПД/цикъл; Меркел ≈0,4, тонично","Pacinian ≈1 AP/cycle; Merkel ≈0.4, tonic"),L("само Меркел следва","only Merkel follows")],a:1,set:{"pre": "vib", "sl": {"rt": 3}},
  expl:L("Бавният филтър на Меркел изглажда 250 Hz.","Merkel's slow filter smooths 250 Hz.")},
 {q:L("Лидокаин 50 % вместо 95 %?","Lidocaine 50 % instead of 95 %?"),
  opts:[L("нищо не се променя","nothing changes"),L("праг ≈−40 mV; влакното мълчи, но ≈5 от 20 стрелят","threshold ≈−40 mV; the fiber is silent, but ≈5 of 20 fire"),L("RP изчезва","RP disappears")],a:1,set:{"pre": "lido", "sl": {"lido": 50}},
  expl:L("Частичният блок вдига прага; RP остава.","Partial block raises threshold; RP remains.")},
 {q:L("„Изключи Piezo2“: остава ли сигнал?","'Switch off Piezo2': any signal left?"),
  opts:[L("RP = 0 и няма ПД при здрави Nav","RP = 0 and no APs with intact Nav"),L("RP има, ПД няма","RP present, no APs"),L("честотата пада наполовина","the rate halves")],a:0,set:{"pre": "norm", "sl": {}, "ev": "pzb"},
  expl:L("Без трансдуктор няма ток; пресетът връща Piezo2.","No transducer, no current; a preset restores Piezo2.")},
];
const gl=[
 {t:L("Рецепторен потенциал","Receptor potential"),re:"рецептор[а-я]* потенциал[а-я]*|генератор[а-я]* потенциал[а-я]*",d:L("Степенувана локална деполяризация на окончанието; без праг.","Graded local depolarization of the ending; no threshold.")},
 {t:"Piezo2",re:"Piezo2|PIEZO2|Piezo",d:L("Механочувствителен катионен канал (тример); опъването го отваря за Na⁺ и Ca²⁺.","Mechanosensitive cation channel (trimer); tension opens it to Na⁺ and Ca²⁺.")},
 {t:L("Телце на Пачини","Pacinian corpuscle"),re:"телц[а-я]* на Пачини|Пачини",d:L("Капсула от ламели в подкожието; бърза адаптация; вибрация 30–800 Hz.","Lamellar capsule in the subcutis; fast adaptation; 30–800 Hz vibration.")},
 {t:L("Телце на Майснер","Meissner corpuscle"),re:"телц[а-я]* на Майснер|Майснер",d:L("В дермалните папили; бърза адаптация; допир и вибрация 2–80 Hz.","In dermal papillae; fast adaptation; touch and 2–80 Hz vibration.")},
 {t:L("Диск на Меркел","Merkel disc"),re:"диск[а-я]* на Меркел|Меркел",d:L("Клетка на Меркел + окончание; бавна адаптация; натиск и форма.","Merkel cell + ending; slow adaptation; pressure and shape.")},
 {t:L("Адаптация","Adaptation"),re:"адаптаци[а-я]*",d:L("Отслабване на отговора при постоянен дразнител: бърза (фазови) или бавна (тонични).","Waning response to a constant stimulus: fast (phasic) or slow (tonic).")},
 {t:L("Първи възел на Ранвие","First node of Ranvier"),re:"възел[а-я]* на Ранвие|възли[а-я]* на Ранвие",d:L("Първото оголено място на аферента с гъсти Nav; тук възниква ПД.","First bare spot of the afferent with dense Nav; the AP starts here.")},
 {t:L("Популационен код","Population code"),re:"популацион[а-я]* код[а-я]*",d:L("Силата се кодира и с броя на активните влакна.","Strength is also coded by the number of active fibers.")},
 {t:L("Закон на Вебер–Фехнер","Weber–Fechner law"),re:"Вебер[–-]Фехнер[а-я]*",d:L("Усещането расте ≈ с логаритъма на силата на дразнителя.","Sensation grows ≈ with the logarithm of stimulus strength.")},
 {t:L("Лидокаин","Lidocaine"),re:"лидокаин[а-я]*",d:L("Локален анестетик; блокира Nav — няма ПД, RP остава.","Local anesthetic; blocks Nav — no APs, RP remains.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0; PZ = 100; resetB();
    const cfg = {
      key: ID, h2: L("Сетивни рецептори: рецепторен потенциал и кодиране", "Sensory receptors: receptor potential and coding"),
      lead: L("Натискът се превръща в степенуван рецепторен потенциал, а първият възел на Ранвие го кодира в честота на ПД. Смени силата, типа рецептор или вибрацията. 1 s ≈ 50 ms модел-време.", "Pressure becomes a graded receptor potential, and the first node of Ranvier codes it as an AP rate. Change the strength, receptor type or vibration. 1 s ≈ 50 ms model time."),
      ch: 400, cw: 640, speed: 50, dtmax: 0.05, hmax: 600, recdt: 0.4, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP, plots,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: v.l, f: v.f }])),
      init: p => { PZ = 100; S.p = full(p); S.s = M.init(S.p); S.t = 0; resetB(); return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt; push(S.s); },
      rec: () => { const s = S.s, d = M.derived(s, S.p), sp = s.nT > recNT; recNT = s.nT; return [s.tm, s.RP, sp ? 30 : s.Vn, d.fC, d.nf]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: `<span><i style="background:${C.na}"></i>${T_(L("рецепторен потенциал (Na⁺, Ca²⁺)", "receptor potential (Na⁺, Ca²⁺)"))}</span><span><i style="background:${C.k}"></i>${T_(L("потенциал на възела", "node potential"))}</span><span><i style="background:${C.ap}"></i>${T_(L("импулси (ПД)", "impulses (AP)"))}</span><span><i style="background:${C.pc}"></i>${T_(L("деформация", "deformation"))}</span><span><i style="background:${C.s1}"></i>${T_(L("влакна ×10", "fibers ×10"))}</span>`
    };
    mkSim(main, cfg);
    const card = main.querySelector(".card");
    if (!(window.SEC3D && SEC3D[ID]) || !card) return;
    const box = document.createElement("div");
    box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460) : `<div id="w3${ID}" style="height:460px"></div>`;
    const w3 = box.firstElementChild; card.parentNode.insertBefore(w3, card);
    const get = () => Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p, t: S.t });
    try { const stop = SEC3D[ID].mount(w3, get); if (typeof stop === "function") (window.__cleanups = window.__cleanups || []).push(stop); } catch (e) { console.error(e); }
  }
  if (typeof STAGES !== "undefined") delete STAGES[ID];
  zRegister(ID, { name: L("Сетивни рецептори: рецепторен потенциал и кодиране", "Sensory receptors: receptor potential and coding"), view, tests, exp: EXP, gl, en: EN });
})();
