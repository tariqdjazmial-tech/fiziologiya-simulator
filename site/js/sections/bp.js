/* ===== bp: измерване на артериалното налягане по Коротков (надградена тема) =====
   Спецификация: design/topics/bp/spec.json. Източник: Guyton & Hall гл. 15 (аускултаторен метод).
   Скритите параметри (cuffK, armH, gapLo/gapHi, ar, af, pumpOff) се държат в HID; пресетите, експериментите и бутоните ev ги задават
   и започват ново измерване. Звукът (Web Audio) е пренесен от старата bpsim.js: удар при всеки чут тон; характер по фаза на Коротков. */
(function () {
  "use strict";
  const ID = "bp";
// Измерване на артериалното налягане по Коротков — референтен модел (spec: design/topics/bp/spec.json).
// Време: СЕКУНДИ. Процес: напомпване на маншета над систолното, после бавно изпускане (вентил p.rate mmHg/s).
// Пулсова вълна Part(t) между диастолно и систолно, с инцизура (G&H гл. 15). Под маншета артерията се
// отваря, когато Part > ефективното налягане на маншета Pceff = Pcuff·cuffK. Тонът на Коротков е удар при
// рязкото отваряне на частично притисната артерия (турбулентен поток); фази I–V. Моделът сам „чува" първия
// тон (→ измерено систолно SBPm) и изчезването им (→ измерено диастолно DBPm) и ги сравнява с истинските.
// Грешки: тесен/широк маншет (cuffK), бързо изпускане (между два удара маншетът пада много), хидростатика
// (0,77 mmHg/cm), аортна регургитация (тоновете не изчезват → фаза V при 0), аускултаторна празнина,
// предсърдно мъждене (неравни удари). Чист JS, без DOM и без звук. getState = state + derived.
(window.__M=window.__M||{})["bp"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)), fr=x=>x-Math.floor(x);
const HYD=0.77; // mmHg на cm кръвен стълб (плътност на кръвта; G&H гл. 15)
// пулсова вълна: бърз възход, връх (=систолно), инцизура, диастолно спадане; ar → бързо диастолно изтичане
const wave=(f,s,d,ar)=>{f=cl(f,0,1);let u;
 if(f<0.13)u=Math.sin(f/0.13*Math.PI/2);
 else if(f<0.36)u=1-0.18*((f-0.13)/0.23);
 else if(f<0.4)u=0.82-0.12*((f-0.36)/0.04);
 else if(f<0.46)u=0.7+0.06*Math.sin((f-0.4)/0.06*Math.PI);
 else u=0.76*Math.exp(-(f-0.46)*(ar?5.5:2.6));
 return d+(s-d)*Math.max(0,u);};
const afRR=bi=>0.68+0.64*fr(bi*0.754+0.3);   // предсърдно мъждене: неравен R–R интервал
const afAMP=bi=>0.82+0.36*fr(bi*0.517+0.11); // и различна сила (ударен обем) на ударите
const M={
 params0:()=>({rate:2.5,Strue:120,Dtrue:80,HR:70,cuffK:1,armH:0,
   gapLo:0,gapHi:0,ar:0,af:0,
   kOpen:18,pumpOff:30,pumpRate:40}),
 trueP(p){const strE=p.Strue+HYD*p.armH;const dtrE=Math.min(p.Dtrue+HYD*p.armH,strE-10);return {strE,dtrE};},
 init(p){return {Pcuff:0,tb:0,bi:0,rising:1,heard:0,SBPm:0,DBPm:0,lastAudPc:0,toneAmp:0,t:0};},
 step(s,p,dt){
  const tp=M.trueP(p),strE=tp.strE,dtrE=tp.dtrE;
  let Pcuff=s.Pcuff,rising=s.rising,tb=s.tb+dt,bi=s.bi,heard=s.heard,
      SBPm=s.SBPm,DBPm=s.DBPm,lastAudPc=s.lastAudPc,toneAmp=s.toneAmp*Math.pow(0.02,dt);
  const tgt=strE/p.cuffK+p.pumpOff;
  if(rising){Pcuff=Math.min(tgt,Pcuff+p.pumpRate*dt);if(Pcuff>=tgt-1e-6)rising=0;}
  else Pcuff=Math.max(0,Pcuff-p.rate*(1+0.002*Pcuff)*dt);
  const RR=60/p.HR*(p.af?afRR(bi):1);
  if(tb>=RR){tb-=RR;bi++;
   const Speak=strE*(p.af?afAMP(bi):1),pe=Pcuff*p.cuffK;
   const inGap=p.gapLo>0&&pe>p.gapLo&&pe<p.gapHi;
   let aud=false,amp=0;
   if(!rising&&pe<Speak&&pe>0.5&&!inGap){
    if(pe>dtrE){const r=(Speak-pe)/Math.max(10,Speak-dtrE);amp=r<0.15?0.55:r<0.4?0.45:pe>dtrE+8?1:0.35;aud=true;}
    else if(p.ar&&pe>2){amp=0.35;aud=true;}
   }
   if(!rising){
    if(aud){
     if(!heard){SBPm=Math.round(Pcuff);heard=1;}
     if(p.ar&&heard===1&&!DBPm&&pe<=dtrE+8){DBPm=Math.round(Pcuff);heard=2;}
     lastAudPc=Pcuff;toneAmp=amp;
    }else if(!p.ar&&heard===1&&!DBPm&&pe<=dtrE){DBPm=Math.round(lastAudPc);heard=2;}
   }
  }
  return {Pcuff,tb,bi,rising,heard,SBPm,DBPm,lastAudPc,toneAmp,t:s.t+dt};
 },
 derived(s,p){
  const tp=M.trueP(p),strE=tp.strE,dtrE=tp.dtrE;
  const RR=60/p.HR*(p.af?afRR(s.bi):1),Speak=strE*(p.af?afAMP(s.bi):1);
  const Part=s.rising?strE+p.pumpOff:wave(s.tb/RR,Speak,dtrE,p.ar);
  const pe=s.Pcuff*p.cuffK,Ptm=Part-pe,openFrac=cl((Part-pe)/p.kOpen,0,1);
  let korPh=0;const inGap=p.gapLo>0&&pe>p.gapLo&&pe<p.gapHi;
  if(!s.rising&&!inGap&&pe<Speak){
   if(pe>dtrE){const r=(Speak-pe)/Math.max(10,Speak-dtrE);korPh=r<0.15?1:r<0.4?2:pe>dtrE+8?3:4;}
   else korPh=(p.ar&&pe>2)?4:5;
  }
  const PP=(s.SBPm&&s.DBPm)?s.SBPm-s.DBPm:0,MAPm=(s.SBPm&&s.DBPm)?s.DBPm+PP/3:0;
  return {strE,dtrE,Pceff:pe,Part,Ptm,openFrac,korPh,
   errS:s.SBPm?s.SBPm-p.Strue:0,errD:s.DBPm?s.DBPm-p.Dtrue:0,PP,MAPm};
 }};
return M})();

  const M = window.__M[ID];
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const U = x => L(x, x);
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const C = { art: "#e03131", cuff: "#4dabf7", tone: "#9c36b5", gr: "#868e96" };

  const HID0 = () => ({});
  let HID = HID0();
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0, h: [], tn: [] };
  const KEYS = ["rate", "Strue", "Dtrue", "HR"];
  let HOLD = 0, SND = 0, lastRec = -1;
  let UM = { sys: null, dia: null, marks: [] };            // ръчно отчитане на потребителя
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); Object.assign(o, HID); return o; };
  const reset = p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; S.h = []; S.tn = []; HOLD = 0; lastRec = -1; UM = { sys: null, dia: null, marks: [] }; return S.s; };
  const setHid = (h, s, p) => { HID = Object.assign(HID0(), h); S.p = full(p); Object.assign(s, M.init(S.p)); S.t = 0; S.h = []; S.tn = []; HOLD = 0; lastRec = -1; UM = { sys: null, dia: null, marks: [] }; };
  const hidEv = h => ({ l: "", f: (s, p) => setHid(h, s, p) });

  /* ---- звук: удар (нискочестотен тон + шумов импулс); шум при фаза II, приглушен при фаза IV ---- */
  let AC = null, MG = null;
  const audio = () => { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); MG = AC.createGain(); MG.gain.value = 0.9; MG.connect(AC.destination); } catch (e) { AC = null; } };
  const thump = (amp, kind) => {
    if (!AC || !SND || amp <= 0.01) return;
    const t0 = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(), lp = AC.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = kind === "muffled" ? 140 : kind === "crisp" ? 420 : 300;
    o.type = "sine"; o.frequency.setValueAtTime(kind === "muffled" ? 48 : 62, t0); o.frequency.exponentialRampToValueAtTime(34, t0 + 0.12);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.9 * amp, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (kind === "muffled" ? 0.2 : 0.13));
    o.connect(g); g.connect(lp); lp.connect(MG); o.start(t0); o.stop(t0 + 0.25);
    const n = Math.floor(AC.sampleRate * (kind === "murmur" ? 0.16 : 0.05)), buf = AC.createBuffer(1, n, AC.sampleRate), dd = buf.getChannelData(0);
    for (let i = 0; i < n; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, kind === "murmur" ? 1 : 3);
    const src = AC.createBufferSource(), ng = AC.createGain(), bp = AC.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = kind === "murmur" ? 260 : kind === "crisp" ? 520 : 300; bp.Q.value = 0.9; src.buffer = buf;
    ng.gain.value = (kind === "murmur" ? 0.55 : kind === "muffled" ? 0.12 : 0.3) * amp; src.connect(bp); bp.connect(ng); ng.connect(MG); src.start(t0);
  };

  const CUFFS = [{ k: 1, n: L("подходящ", "correct") }, { k: 0.86, n: L("тесен", "too narrow") }, { k: 1.06, n: L("широк", "too wide") }];
  const ARMS = [{ h: 0, n: L("на нивото на сърцето", "at heart level") }, { h: 30, n: L("30 cm под сърцето", "30 cm below the heart") }, { h: -20, n: L("20 cm над сърцето", "20 cm above the heart") }];
  const nearest = (arr, key, v) => arr.reduce((b, x) => Math.abs(x[key] - v) < Math.abs(b[key] - v) ? x : b, arr[0]);

  const HP = {
    norm: {}, htn: {}, gap: { gapLo: 132, gapHi: 150 }, ar: { ar: 1 }, brady: {}, af: { af: 1 }, child: {}, small: { cuffK: 0.86 }
  };
  const EV = {
    newm: { l: L("Ново измерване", "New measurement"), f: (s, p) => { const h = Object.assign({}, HID); delete h.pumpOff; setHid(h, s, p); } },
    pump: { l: L("Помпай (+30)", "Pump (+30)"), f: (s, p) => { const po = Math.min(120, (S.p.pumpOff || 30) + 30); HID = Object.assign({}, HID, { pumpOff: po }); S.p = full(p); s.rising = 1; s.heard = 0; s.SBPm = 0; s.DBPm = 0; s.lastAudPc = 0; UM = { sys: null, dia: null, marks: [] }; } },
    hold: { l: L("Задръж / пусни налягането", "Hold / release the pressure"), f: (s) => { if (!s.rising) HOLD ^= 1; } },
    sys: { l: L("Чух първия тон → систолно", "Heard the first tone → systolic"), f: (s) => { if (s.rising) return; UM.sys = Math.round(s.Pcuff); UM.marks.push({ t: S.t, y: s.Pcuff, c: C.art, l: "С" }); } },
    dia: { l: L("Тоновете изчезнаха → диастолно", "Tones vanished → diastolic"), f: (s) => { if (s.rising) return; UM.dia = Math.round(s.Pcuff); UM.marks.push({ t: S.t, y: s.Pcuff, c: C.cuff, l: "Д" }); } },
    snd: { l: L("Звук: изкл.", "Sound: off"), f: () => { audio(); SND ^= 1; if (AC && AC.state === "suspended") AC.resume(); const b = document.querySelector('[data-ev="snd"]'); if (b) b.textContent = T_(SND ? L("Звук: вкл.", "Sound: on") : L("Звук: изкл.", "Sound: off")); } },
    cuff: { l: L("Смени маншета (подходящ / тесен / широк)", "Change the cuff (correct / narrow / wide)"), f: (s, p) => { const i = CUFFS.indexOf(nearest(CUFFS, "k", S.p.cuffK)); setHid(Object.assign({}, HID, { cuffK: CUFFS[(i + 1) % 3].k }), s, p); } },
    arm: { l: L("Смени ръката (на нивото / под / над сърцето)", "Change the arm (level / below / above the heart)"), f: (s, p) => { const i = ARMS.indexOf(nearest(ARMS, "h", S.p.armH)); setHid(Object.assign({}, HID, { armH: ARMS[(i + 1) % 3].h }), s, p); } }
  };
  Object.assign(EV, {
    tpump: { l: L("Помпай (+30 mmHg)", "Pump (+30 mmHg)"), f: s => { if (!TS || TS.done) return; TS.target = Math.min(300, Math.max(s.Pcuff, TS.target || 0) + 30); HOLD = 1; tBtn(); } },
    tvalve: { l: L("Отвори вентила", "Open the valve"), f: () => { if (!TS || TS.done || TS.target) return; HOLD ^= 1; tBtn(); } },
    tlight: { l: L("Светлинен тон: изкл.", "Tone light: off"), f: () => { if (TS) TS.light ^= 1; tBtn(); } },
    tnext: { l: L("Следващ пациент", "Next patient"), f: () => { if (!TS || TS.i + 1 >= TS.n) tStart(); else { TS.i++; tPatient(); } } }
  });
  Object.keys(HP).forEach(k => { EV["p_" + k] = hidEv(HP[k]); });
  const PRE = {
    norm: { n: L("Здрав възрастен 120/80", "Healthy adult 120/80"), set: {}, ev: "p_norm", info: L("Правилна техника: ≈118/82, грешка ≈2 mmHg; MAP ≈93.", "Correct technique: ≈118/82, error ≈2 mmHg; MAP ≈93.") },
    htn: { n: L("Хипертония 165/100", "Hypertension 165/100"), set: { Strue: 165, Dtrue: 100, HR: 78 }, ev: "p_htn", info: L("Отчита ≈164/101; пулсово ≈63, MAP ≈122.", "Reads ≈164/101; pulse pressure ≈63, MAP ≈122.") },
    gap: { n: L("Хипертония с аускултаторна празнина", "Hypertension with auscultatory gap"), set: { Strue: 178, Dtrue: 104, HR: 72 }, ev: "p_gap", info: L("Тиха зона 132–150. Помпай високо → ≈177/105; иначе рискуваш 150 за систолно.", "Silent zone 132–150. Pump high → ≈177/105; else you risk 150 as systolic.") },
    ar: { n: L("Аортна регургитация 150/45", "Aortic regurgitation 150/45"), set: { Strue: 150, Dtrue: 45, HR: 84 }, ev: "p_ar", info: L("Широко пулсово; тоновете почти до 0 → диастолно = фаза IV ≈51.", "Wide pulse pressure; tones nearly to 0 → diastolic = phase IV ≈51.") },
    brady: { n: L("Брадикардия 48/min", "Bradycardia 48/min"), set: { Strue: 125, Dtrue: 78, HR: 48 }, ev: "p_brady", info: L("Редки удари, по-груба стъпка, но отчита ≈123/78.", "Sparse beats, coarser step, but reads ≈123/78.") },
    af: { n: L("Предсърдно мъждене", "Atrial fibrillation"), set: { Strue: 132, Dtrue: 84, HR: 96 }, ev: "p_af", info: L("Неравен ритъм → систолното варира (≈146/85 тук); осреднявай.", "Irregular rhythm → systolic varies (≈146/85 here); average.") },
    child: { n: L("Дете 8 г. 100/60", "Child, age 8, 100/60"), set: { Strue: 100, Dtrue: 60, HR: 92 }, ev: "p_child", info: L("Отчита ≈100/60; при деца диастолно може на фаза IV.", "Reads ≈100/60; in children diastolic may be phase IV.") },
    small: { n: L("Тесен маншет при обемна мишница", "Narrow cuff on a large arm"), set: { Strue: 130, Dtrue: 84, HR: 72 }, ev: "p_small", info: L("Тесен маншет (cuffK 0,86): ≈149/100 — силно надценяване.", "Narrow cuff (cuffK 0.86): ≈149/100 — large overestimate.") }
  };
  const SL = [
    { k: "rate", label: L("Скорост на изпускане (вентил)", "Deflation rate (valve)"), min: 1, max: 10, step: 0.5, value: 2.5, d: 1, unit: U("mmHg/s"), hint: L("правилно 2–3; по-бързо → подценяване на систолното", "correct 2–3; faster → underestimated systolic") },
    { k: "Strue", label: L("Истинско систолно налягане", "True systolic pressure"), min: 80, max: 220, step: 1, value: 120, unit: U("mmHg"), hint: L("върхът на пулсовата вълна", "peak of the pulse wave") },
    { k: "Dtrue", label: L("Истинско диастолно налягане", "True diastolic pressure"), min: 30, max: 130, step: 1, value: 80, unit: U("mmHg"), hint: L("най-ниската точка на вълната", "lowest point of the wave") },
    { k: "HR", label: L("Сърдечна честота", "Heart rate"), min: 40, max: 150, step: 1, value: 70, unit: U("/min"), hint: L("определя интервала между ударите", "sets the interval between beats") }
  ];
  const TX = {
    ttl: L("Налягане във времето, mmHg", "Pressure over time, mmHg"), s: L("време, s", "time, s"),
    art: L("артерия", "artery"), cuff: L("маншет", "cuff"), tone: L("чут тон", "audible tone"),
    gau: L("Манометър, mmHg", "Manometer, mmHg"), ph: L("Фаза на Коротков", "Korotkoff phase"),
    tr: L("Истинско (на нивото на маншета)", "True (at cuff level)"), me: L("Измерено", "Measured"), you: L("Твоето отчитане", "Your reading"), er: L("Грешка", "Error"),
    p0: L("няма тон", "no tone"), pu: L("помпане: артерията е затворена", "inflating: the artery is closed"),
    p1: L("I — ясен удар (систолно)", "I — clear tap (systolic)"), p2: L("II — шум", "II — murmur"), p3: L("III — по-ясен удар", "III — louder tap"),
    p4: L("IV — приглушен тон", "IV — muffled tone"), p5: L("V — тишина (диастолно)", "V — silence (diastolic)"),
    hold: L("налягането е задържано", "pressure held"), ph0: L("Над систолното: тишина.", "Above systolic: silence.")
  };
  const PH = [TX.p0, TX.p1, TX.p2, TX.p3, TX.p4, TX.p5];
  const WIN = 14;

  function draw(g, pp, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W = 640, H = 450;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const dim = "rgba(255,255,255,.6)", ttl = "rgba(255,255,255,.85)";
    const X0 = 44, XW = 360, Y0 = 34, PH_ = 250;
    const ymax = Math.max(200, Math.ceil((P.Strue + 20 + P.pumpOff + 12) / 20) * 20);
    const t1 = Math.max(WIN, S.t), t0 = t1 - WIN;
    const Xv = v => X0 + (v - t0) / WIN * XW, Yv = v => Y0 + PH_ - cl(v, 0, ymax) / ymax * PH_;
    g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(X0, Y0, XW, PH_); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(X0, Y0, XW, PH_);
    txt(T_(TX.ttl), X0, Y0 - 12, 11, ttl, 600);
    const step = ymax > 240 ? 60 : 50;
    for (let v = 0; v <= ymax; v += step) { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X0, Yv(v), XW, 1); txt(f(v, 0), X0 - 4, Yv(v) + 3.5, 9.5, dim, 400, "right"); }
    for (let v = Math.ceil(t0 / 2) * 2; v <= t1; v += 2) { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(Xv(v), Y0, 1, PH_); txt(f(v, 0), Xv(v), Y0 + PH_ + 12, 9.5, dim, 400, "center"); }
    txt(T_(TX.s), X0 + XW / 2, Y0 + PH_ + 25, 10, dim, 400, "center");
    g.save(); g.beginPath(); g.rect(X0, Y0, XW, PH_); g.clip();
    // истинско систолно/диастолно (на нивото на маншета) — тънки прекъснати
    g.setLineDash([4, 3]); g.strokeStyle = "rgba(224,49,49,.45)"; g.lineWidth = 1;
    [d.strE, d.dtrE].forEach(v => { g.beginPath(); g.moveTo(X0, Yv(v)); g.lineTo(X0 + XW, Yv(v)); g.stroke(); }); g.setLineDash([]);
    const poly = (key, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); let on = false;
      S.h.forEach(r => { if (r.t < t0 - 0.1 || r[key] == null) { on = false; return; } const x = Xv(r.t), y = Yv(r[key]); on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; }); g.stroke(); };
    poly("pa", C.art, 2); poly("pc", C.cuff, 2.4);
    S.tn.forEach(r => { if (r.t < t0) return; const x = Xv(r.t), a = r.a; g.fillStyle = "rgba(156,54,181," + (0.35 + 0.5 * a) + ")"; g.fillRect(x - 1, Y0 + PH_ - 4 - 26 * a, 2, 26 * a + 4);
      g.fillStyle = C.tone; g.beginPath(); g.arc(x, Yv(r.pc), 3 + 2 * a, 0, 6.283); g.fill(); });
    UM.marks.forEach(m => { if (m.t < t0) return; g.fillStyle = m.c; g.fillRect(Xv(m.t) - 1, Y0, 2, PH_); });
    g.restore();
    UM.marks.forEach(m => { if (m.t >= t0) txt(T_(m.l === "С" ? L("С", "S") : L("Д", "D")), Xv(m.t) + 3, Y0 + 11, 10, m.c, 700); });
    // легенда
    [[TX.art, C.art, 0], [TX.cuff, C.cuff, 0], [TX.tone, C.tone, 1]].forEach((r, i) => { const x = X0 + i * 122, y = Y0 + PH_ + 44;
      if (r[2]) { g.fillStyle = r[1]; g.beginPath(); g.arc(x + 8, y - 3.5, 4, 0, 6.283); g.fill(); } else { g.strokeStyle = r[1]; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y - 3.5); g.lineTo(x + 16, y - 3.5); g.stroke(); }
      txt(T_(r[0]), x + 21, y, 10, dim); });
    // отчетени стойности (ляво долу)
    const row = (y, lab, val, col) => { txt(T_(lab), X0, y, 10.5, dim); txt(val, X0 + XW, y, 12, col || "#fff", 700, "right"); };
    const mm = T_(L("mmHg", "mmHg"));
    row(Y0 + PH_ + 70, TX.tr, f(d.strE, 0) + " / " + f(d.dtrE, 0) + " " + mm);
    row(Y0 + PH_ + 90, TX.you, (UM.sys != null ? UM.sys : "—") + " / " + (UM.dia != null ? UM.dia : "—") + " " + mm);
    const er = s.SBPm && s.DBPm ? (d.errS >= 0 ? "+" : "") + f(d.errS, 0) + " / " + (d.errD >= 0 ? "+" : "") + f(d.errD, 0) + " " + mm : "—";
    row(Y0 + PH_ + 110, TX.er, er, s.SBPm && s.DBPm && (Math.abs(d.errS) > 5 || Math.abs(d.errD) > 5) ? C.art : "#fff");
    // манометър (дясно)
    const RX = 428, RW = 200, cx = RX + RW / 2, cy = 124, r = 80, GM = 300, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    txt(T_(TX.gau), RX, Y0 - 12, 11, ttl, 600);
    g.fillStyle = "rgba(255,255,255,.05)"; g.beginPath(); g.arc(cx, cy, r + 8, 0, 6.283); g.fill(); g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1; g.stroke();
    g.strokeStyle = C.cuff; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, a0, a0 + (a1 - a0) * cl(d.Pceff / GM, 0, 1)); g.stroke();
    for (let v = 0; v <= GM; v += 10) { const a = a0 + (a1 - a0) * v / GM, big = v % 50 === 0, r2 = r - (big ? 11 : 6);
      g.strokeStyle = "rgba(255,255,255," + (big ? 0.7 : 0.35) + ")"; g.lineWidth = 1; g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); g.stroke();
      if (big) txt(f(v, 0), cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22) + 3.5, 9.5, dim, 400, "center"); }
    const an = a0 + (a1 - a0) * cl(s.Pcuff / GM, 0, 1);
    g.strokeStyle = "#fff"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(cx - Math.cos(an) * 10, cy - Math.sin(an) * 10); g.lineTo(cx + Math.cos(an) * (r - 6), cy + Math.sin(an) * (r - 6)); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(cx, cy, 4, 0, 6.283); g.fill();
    txt(f(s.Pcuff, 0), cx, cy + 40, 18, "#fff", 700, "center");
    if (HOLD) txt(T_(TX.hold), cx, cy + 56, 10, C.cuff, 600, "center");
    // фаза на Коротков I–V
    txt(T_(TX.ph), RX, 232, 11, ttl, 600);
    ["I", "II", "III", "IV", "V"].forEach((nm, i) => { const x = RX + i * 41, on = d.korPh === i + 1;
      g.fillStyle = on ? C.tone : "rgba(255,255,255,.08)"; g.fillRect(x, 240, 36, 26); txt(nm, x + 18, 258, 12, on ? "#fff" : dim, 700, "center"); });
    txt(T_(s.rising ? TX.pu : PH[d.korPh]), RX, 284, 10.5, "#fff", 600);
    // отчетено от модела
    txt(T_(TX.me), RX, 318, 11, ttl, 600);
    txt((s.SBPm ? s.SBPm : "—") + " / " + (s.DBPm ? s.DBPm : "—"), RX, 346, 24, "#fff", 700);
    txt(mm, RX + RW, 346, 11, dim, 400, "right");
    txt(T_(L("истинско", "true")) + " " + f(P.Strue, 0) + " / " + f(P.Dtrue, 0), RX, 366, 10.5, dim);
    txt(T_(L("пулсово", "pulse")) + " " + (d.PP ? f(d.PP, 0) : "—") + " · MAP " + (d.MAPm ? f(d.MAPm, 0) : "—"), RX, 384, 10.5, dim);
  }
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P), mm = T_(L("mmHg", "mmHg"));
    const ph = s.rising ? T_(L("помпане", "inflating")) : T_(PH[d.korPh]);
    const both = s.SBPm && s.DBPm;
    return [[L("Истинско (S/D, на нивото на маншета)", "True (S/D, at cuff level)"), f(d.strE, 0) + " / " + f(d.dtrE, 0) + " " + mm],
      [L("Измерено (S/D)", "Measured (S/D)"), (s.SBPm || "—") + " / " + (s.DBPm || "—") + " " + mm],
      [L("Грешка (S/D)", "Error (S/D)"), both ? (d.errS >= 0 ? "+" : "") + f(d.errS, 0) + " / " + (d.errD >= 0 ? "+" : "") + f(d.errD, 0) + " " + mm : "—"],
      [L("Твоето отчитане (S/D)", "Your reading (S/D)"), (UM.sys != null ? UM.sys : "—") + " / " + (UM.dia != null ? UM.dia : "—") + " " + mm],
      [L("Пулсово налягане", "Pulse pressure"), d.PP ? f(d.PP, 0) + " " + mm : "—"],
      [L("Средно артериално (MAP)", "Mean arterial pressure (MAP)"), d.MAPm ? f(d.MAPm, 0) + " " + mm : "—"],
      [L("Налягане в маншета", "Cuff pressure"), f(s.Pcuff, 0) + " " + mm],
      [L("Фаза на Коротков", "Korotkoff phase"), ph],
      [L("Маншет", "Cuff"), T_(nearest(CUFFS, "k", P.cuffK).n)],
      [L("Ръка", "Arm"), T_(nearest(ARMS, "h", P.armH).n)]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    if (s.rising) return T_(L("Маншетът се помпа над систолното налягане: артерията е притисната, няма кръвоток и няма тон. Щом е напомпан, пусни въздуха и слушай.", "The cuff is inflated above systolic pressure: the artery is squeezed shut, so there is no flow and no tone. Once it is inflated, let the air out and listen."));
    if (P.ar) return T_(L("Аортна регургитация: диастолното е ниско, тоновете не изчезват и при фаза V се чува почти до 0. Като диастолно се отчита приглушаването (фаза IV), затова се чете по-високо от истинското.", "Aortic regurgitation: diastolic pressure is low and the tones do not vanish; they are heard almost down to 0. Muffling (phase IV) is read as diastolic, so it reads higher than the true value."));
    if (P.cuffK < 0.95) return T_(L("Тесен маншет предава по-малко налягане към артерията: тя се отваря при по-високо налягане в маншета, затова измереното е надценено.", "A narrow cuff transmits less pressure to the artery: it opens at a higher cuff pressure, so the measured value is overestimated."));
    if (P.cuffK > 1.02) return T_(L("Широк маншет предава повече налягане към артерията, затова измереното е подценено.", "A wide cuff transmits more pressure to the artery, so the measured value is underestimated."));
    if (P.gapLo > 0) return T_(L("Аускултаторна празнина: тоновете замлъкват между 132 и 150 mmHg. Ако започнеш от нисък напомпан маншет, ще вземеш 150 за систолно. Затова помпай над истинското систолно.", "Auscultatory gap: the tones go silent between 132 and 150 mmHg. If the cuff is not inflated high enough, 150 is mistaken for the systolic. So pump above the true systolic."));
    if (P.rate > 5) return T_(L("Бързо изпускане: между два удара маншетът пада с няколко mmHg, затова първият тон се чува късно (систолното е подценено), а изчезването — рано или късно по грешка на стъпката.", "Fast deflation: the cuff drops several mmHg between two beats, so the first tone is caught late (systolic underestimated) and the disappearance with a coarse step."));
    if (P.af) return T_(L("Предсърдно мъждене: ударите са неравни по ритъм и сила, затова систолното варира от удар на удар. Осредни няколко отчитания.", "Atrial fibrillation: beats are irregular in rhythm and strength, so systolic varies from beat to beat. Average several readings."));
    if (P.armH > 5) return T_(L("Ръката под нивото на сърцето добавя ≈0,77 mmHg на всеки cm (хидростатично налягане): и двете стойности се отчитат по-високи.", "An arm below heart level adds ≈0.77 mmHg per cm (hydrostatic pressure): both values read higher."));
    if (P.armH < -5) return T_(L("Ръката над нивото на сърцето намалява налягането с ≈0,77 mmHg на cm: и двете стойности се отчитат по-ниски.", "An arm above heart level lowers the pressure by ≈0.77 mmHg per cm: both values read lower."));
    if (P.HR < 55) return T_(L("Рядък ритъм: ударите са далече един от друг, затова отчитането се стъпва по-грубо. Изпускай още по-бавно.", "Slow rhythm: beats are far apart, so the reading steps more coarsely. Deflate even more slowly."));
    return T_(L("Първият тон (фаза I) се чува, когато налягането в маншета падне под систолното: върхът на пулса отваря артерията. Тоновете стават по-ясни (III), после приглушени (IV) и изчезват (V) при диастолното налягане.", "The first tone (phase I) is heard when the cuff pressure falls below systolic: the pulse peak opens the artery. The tones become louder (III), then muffled (IV) and vanish (V) at diastolic pressure."));
  }

  /*GEN:BEGIN*/
const tests=[
 {q:L("Какво поражда тоновете на Коротков?","What produces the Korotkoff sounds?"),
  opts:[L("Съкращението на предсърдията","Contraction of the atria"),L("Затварянето на сърдечните клапи","Closure of the heart valves"),L("Турбулентен поток и трептене на стената при рязкото отваряне на притиснатата артерия","Turbulent flow and wall vibration as the compressed artery snaps open"),L("Триенето на маншета в кожата","Friction of the cuff on the skin")],a:2,lvl:"R",stg:3,
  why:[L("Предсърдното съкращение не поражда звук, който се чува със слушалка над артерията.","Atrial contraction does not make a sound audible with a stethoscope over the artery."),
   L("Сърдечните тонове от клапите се чуват над сърцето, а не над a. brachialis под маншета.","Valve-generated heart sounds are heard over the heart, not over the brachial artery under the cuff."),
   L("Вярно: когато притиснатата артерия се отваря за миг, струята е турбулентна и стената трепти — това е тонът.","Correct: when the compressed artery opens for an instant the jet is turbulent and the wall vibrates — that is the tone."),
   L("Маншетът не търка кожата; звукът идва от кръвотока в артерията.","The cuff does not rub the skin; the sound comes from blood flow in the artery.")],
  expl:L("Тонът е удар при рязкото отваряне на частично притисната артерия.","The tone is a knock from the sudden opening of a partly compressed artery.")},
 {q:L("Кога се чува първият тон (фаза I)?","When is the first tone (phase I) heard?"),
  opts:[L("Когато падне под диастолното","When it drops below diastolic"),L("Когато маншетът падне малко под систолното","When the cuff drops just below systolic"),L("При средното артериално налягане","At the mean arterial pressure"),L("Веднага щом започне изпускането","As soon as deflation starts")],a:1,lvl:"R",stg:3,
  why:[L("Под диастолното артерията е отворена през целия цикъл и тонове няма.","Below diastolic the artery is open through the whole cycle and there are no tones."),
   L("Вярно: при фаза I маншетът току-що е паднал под върховото (систолно) налягане и артерията се отваря за миг на върха на пулса.","Correct: at phase I the cuff has just fallen below the peak (systolic) pressure and the artery opens briefly at the pulse peak."),
   L("Средното налягане е между двете и не бележи появата на тоновете.","The mean pressure lies between the two and does not mark the onset of the tones."),
   L("В началото маншетът е над систолното, артерията е затворена и има тишина.","At the start the cuff is above systolic, the artery is closed and it is silent.")],
  expl:L("Първи тон = систолно (SBPm).","First tone = systolic (SBPm).")},
 {q:L("Кое съответства на диастолното налягане при възрастен?","What corresponds to diastolic pressure in an adult?"),
  opts:[L("Фаза V — изчезване на тоновете","Phase V — disappearance of the tones"),L("Фаза IV","Phase IV"),L("Фаза II","Phase II"),L("Фаза III","Phase III")],a:0,lvl:"R",stg:5,
  why:[L("Вярно: при възрастни диастолното е фаза V — пълното изчезване на тоновете.","Correct: in adults diastolic is phase V — the complete disappearance of the tones."),
   L("Фаза IV (приглушаване) се ползва при деца и при аортна регургитация, но не е стандартът при възрастни.","Phase IV (muffling) is used in children and in aortic regurgitation, but is not the adult standard."),
   L("Фаза II са шумните тонове между систолното и диастолното.","Phase II is the swishing tones between systolic and diastolic."),
   L("Фаза III е усилването на тоновете, доста над диастолното.","Phase III is the loudening of the tones, well above diastolic.")],
  expl:L("Фаза V (изчезване) = диастолно при възрастни.","Phase V (disappearance) = diastolic in adults.")},
 {q:L("Защо под диастолното налягане няма тонове?","Why are there no tones below diastolic pressure?"),
  opts:[L("Артерията е напълно затворена","The artery is fully closed"),L("Артерията е отворена през целия цикъл и потокът е ламинарен","The artery is open through the whole cycle and flow is laminar"),L("Сърцето спира между ударите","The heart stops between beats"),L("Маншетът вече е изпуснат докрай","The cuff is already fully deflated")],a:1,lvl:"U",stg:5,
  why:[L("Напълно затворена артерия има при налягане над систолното, не под диастолното.","A fully closed artery occurs above systolic, not below diastolic."),
   L("Вярно: когато маншетът е под диастолното, артерията не се притиска и потокът е ламинарен и тих.","Correct: when the cuff is below diastolic the artery is not compressed and flow is laminar and silent."),
   L("Сърцето не спира; просто потокът вече е непрекъснат и безшумен.","The heart does not stop; the flow is simply continuous and silent now."),
   L("Маншетът още има налягане (= диастолното) в момента на изчезване на тоновете.","The cuff still holds pressure (= diastolic) at the moment the tones vanish.")],
  expl:L("Ламинарен поток = тишина (фаза V).","Laminar flow = silence (phase V).")},
 {q:L("Защо, докато маншетът е над систолното, не се чува нищо?","Why is nothing heard while the cuff is above systolic?"),
  opts:[L("Тоновете са твърде високи за ухото","The tones are too high-pitched for the ear"),L("Слушалката не работи","The stethoscope is broken"),L("Кръвта тече ламинарно","Blood flows laminarly"),L("Артерията е запушена и под маншета няма кръвоток","The artery is occluded and there is no flow under the cuff")],a:3,lvl:"U",stg:2,
  why:[L("Тоновете на Коротков са нискочестотни и се чуват добре; тук просто липсват.","Korotkoff tones are low-pitched and easily heard; here they are just absent."),
   L("Слушалката работи; просто няма какво да предаде.","The stethoscope works; there is simply nothing to transmit."),
   L("Ламинарен поток има под диастолното, не над систолното.","Laminar flow occurs below diastolic, not above systolic."),
   L("Вярно: маншет над систолното притиска артерията затворена през целия цикъл — няма поток, няма тон.","Correct: a cuff above systolic holds the artery closed through the whole cycle — no flow, no tone.")],
  expl:L("Над систолното: затворена артерия, тишина.","Above systolic: closed artery, silence.")},
 {q:L("Каква ширина на маншета е правилна?","What cuff width is correct?"),
  opts:[L("Няма значение","It does not matter"),L("≈40% от обиколката","≈40% of the circumference"),L("≈20% от обиколката на мишницата","≈20% of the arm circumference"),L("Цялата мишница","The whole arm")],a:1,lvl:"U",stg:1,
  why:[L("Размерът има значение — грешен маншет дава систематична грешка.","Size matters — the wrong cuff gives a systematic error."),
   L("Вярно: ширина ≈40% от обиколката (балон ≈80% от дължината) предава налягането точно.","Correct: a width of ≈40% of the circumference (bladder ≈80% of the length) transmits pressure accurately."),
   L("20% е твърде тесен маншет и надценява налягането.","20% is too narrow a cuff and overestimates the pressure."),
   L("Маншет по цялата мишница е прекалено широк и подценява.","A cuff over the whole arm is too wide and underestimates.")],
  expl:L("40% ширина — стандарт (AHA).","40% width — the standard (AHA).")},
 {q:L("С каква скорост се изпуска маншетът и защо?","At what rate is the cuff deflated, and why?"),
  opts:[L("2–3 mmHg/s, за да не пропуснем удари","2–3 mmHg/s, so no beats are missed"),L("10 mmHg/s — по-бързо е по-добре","10 mmHg/s — faster is better"),L("Наведнъж","All at once"),L("0,2 mmHg/s — колкото по-бавно, толкова по-точно","0.2 mmHg/s — the slower the more accurate")],a:0,lvl:"U",stg:6,
  why:[L("Вярно: 2–3 mmHg/s (≈2 на удар) позволява да уловим появата и изчезването на тоновете точно.","Correct: 2–3 mmHg/s (≈2 per beat) lets us catch the onset and disappearance of the tones accurately."),
   L("10 mmHg/s е твърде бързо: между два удара маншетът пада много и стойностите излизат грешни.","10 mmHg/s is too fast: between two beats the cuff drops a lot and the values come out wrong."),
   L("Наведнъж изпускане прави измерването невъзможно.","Releasing all at once makes measurement impossible."),
   L("0,2 mmHg/s е ненужно бавно, причинява венозен застой и болка.","0.2 mmHg/s is needlessly slow, causing venous congestion and pain.")],
  expl:L("2–3 mmHg/s ≈ 2 mmHg на удар.","2–3 mmHg/s ≈ 2 mmHg per beat.")},
 {q:L("Средното артериално налягане при 120/80 mmHg е около:","The mean arterial pressure at 120/80 mmHg is about:"),
  opts:["100 mmHg","110 mmHg","93 mmHg","80 mmHg"],a:2,lvl:"U",stg:7,
  why:[L("100 mmHg надценява — не е просто средно аритметично на двете.","100 mmHg overestimates — it is not simply the arithmetic mean of the two."),
   L("110 mmHg е близо до систолното, а не до средното.","110 mmHg is close to systolic, not to the mean."),
   L("Вярно: MAP ≈ ДН + ПН/3 = 80 + 40/3 ≈ 93 mmHg, защото диастолата трае по-дълго.","Correct: MAP ≈ DBP + PP/3 = 80 + 40/3 ≈ 93 mmHg, because diastole lasts longer."),
   L("80 mmHg е самото диастолно, не средното.","80 mmHg is the diastolic itself, not the mean.")],
  expl:"MAP ≈ DBP + (SBP−DBP)/3."},
 {q:L("Аускултаторна празнина: тоновете изчезват при 150 и се връщат при 132 mmHg. Какво е систолното?","Auscultatory gap: tones vanish at 150 and return at 132 mmHg. What is the systolic?"),
  opts:[L("Около 178 mmHg — над празнината","About 178 mmHg — above the gap"),"150 mmHg","93 mmHg","132 mmHg"],a:0,lvl:"A",stg:6,
  why:[L("Вярно: ако не си помпал достатъчно високо, рискуваш да приемеш 150 за систолно; истинското е над празнината (≈178).","Correct: if you did not pump high enough you risk taking 150 as systolic; the true value is above the gap (≈178)."),
   L("150 е горният край на тихата зона, също не систолното.","150 is the upper edge of the silent zone, also not the systolic."),
   L("93 mmHg е средното налягане, не систолното.","93 mmHg is the mean pressure, not the systolic."),
   L("132 е долният край на празнината, не систолното.","132 is the lower edge of the gap, not the systolic.")],
  expl:L("Помпай ≈30 mmHg над изчезване на радиалния пулс.","Pump ≈30 mmHg above disappearance of the radial pulse.")},
 {q:L("Тесен маншет на обемна мишница. Апаратът показва:","A narrow cuff on a large arm. The device reads:"),
  opts:[L("По-ниско","Lower"),L("Същото","The same"),L("Само диастолно по-ниско","Only diastolic lower"),L("По-високо от истинското","Higher than the true value")],a:3,lvl:"A",stg:6,
  why:[L("По-ниско показва широкият маншет, не тесният.","Reading low is the wide cuff, not the narrow one."),
   L("Размерът има ефект; не е същото.","Size has an effect; it is not the same."),
   L("И систолното, и диастолното се надценяват, не само едното.","Both systolic and diastolic are overestimated, not just one."),
   L("Вярно: тесният маншет предава по-малко от налягането си към артерията, затова е нужно по-високо налягане да я затвори — чете нагоре.","Correct: a narrow cuff transmits less of its pressure to the artery, so more pressure is needed to close it — it reads high.")],
  expl:L("Модел: 130/84 с тесен маншет → ≈149/100.","Model: 130/84 with a narrow cuff → ≈149/100.")},
 {q:L("Ръката виси под нивото на сърцето с ≈30 cm. Показанието:","The arm hangs ≈30 cm below heart level. The reading:"),
  opts:[L("Не се променя","Does not change"),L("Расте с ≈23 mmHg","Rises by ≈23 mmHg"),L("Расте с ≈3 mmHg","Rises by ≈3 mmHg"),L("Пада с ≈23 mmHg","Falls by ≈23 mmHg")],a:1,lvl:"A",stg:6,
  why:[L("Хидростатичният стълб добавя налягане — показанието не остава същото.","The hydrostatic column adds pressure — the reading does not stay the same."),
   L("Вярно: ≈0,77 mmHg/cm × 30 cm ≈ 23 mmHg се добавят и към систолното, и към диастолното.","Correct: ≈0.77 mmHg/cm × 30 cm ≈ 23 mmHg are added to both systolic and diastolic."),
   L("3 mmHg е ефект от ≈4 cm, а не от 30 cm.","3 mmHg is the effect of ≈4 cm, not of 30 cm."),
   L("Налягането расте, не пада, когато ръката е под сърцето.","Pressure rises, not falls, when the arm is below the heart.")],
  expl:L("Мишницата трябва да е на нивото на дясното предсърдие.","The arm must be at the level of the right atrium.")},
 {q:L("Млад мъж, широко пулсово налягане 150/45, тоновете се чуват почти до 0 mmHg. Диагноза и кое се приема за диастолно?","A young man, wide pulse pressure 150/45, tones heard almost to 0 mmHg. Diagnosis and what is taken as diastolic?"),
  opts:[L("Хипертония; фаза V","Hypertension; phase V"),L("Аортна стеноза; фаза V","Aortic stenosis; phase V"),L("Нормална находка; 0 mmHg","Normal finding; 0 mmHg"),L("Аортна регургитация; фаза IV (приглушаване)","Aortic regurgitation; phase IV (muffling)")],a:3,lvl:"A",stg:5,
  why:[L("Хипертонията повишава диастолното, а тук то е ниско (45).","Hypertension raises diastolic, but here it is low (45)."),
   L("Аортната стеноза дава тясно пулсово налягане и късен слаб пулс, не широко.","Aortic stenosis gives a narrow pulse pressure and a late weak pulse, not a wide one."),
   L("0 mmHg не е физиологично диастолно; фаза V тук подвежда.","0 mmHg is not a physiological diastolic; phase V misleads here."),
   L("Вярно: при аортна регургитация обратният ток поддържа тоновете почти до 0, затова диастолното се чете на фаза IV (приглушаване).","Correct: in aortic regurgitation the backflow keeps tones audible nearly to 0, so diastolic is read at phase IV (muffling).")],
  expl:L("Модел: AR 150/45 → фаза V до ≈0, диастолно (фаза IV) ≈51.","Model: AR 150/45 → phase V to ≈0, diastolic (phase IV) ≈51.")},
 {q:L("Пациент с предсърдно мъждене. Защо систолното варира между ударите?","A patient in atrial fibrillation. Why does the systolic vary between beats?"),
  opts:[L("Слушалката не хваща всички тонове","The stethoscope misses some tones"),L("Маншетът пропуска","The cuff leaks"),L("Различното пълнене на камерите дава различен ударен обем и систолен връх","Different ventricular filling gives a different stroke volume and systolic peak"),L("Апаратът е дефектен","The device is faulty")],a:2,lvl:"A",stg:7,
  why:[L("Тоновете се чуват; просто силата им се мени с ударния обем.","The tones are heard; only their loudness changes with stroke volume."),
   L("Пропуск на маншета не би дал вариация, свързана именно с ритъма.","A cuff leak would not give variation tied specifically to the rhythm."),
   L("Вярно: при неравния ритъм диастолното пълнене се мени, затова ударният обем и систолният връх варират от удар до удар.","Correct: with the irregular rhythm diastolic filling varies, so stroke volume and the systolic peak differ beat to beat."),
   L("Апаратът е наред; вариацията е физиологична.","The device is fine; the variation is physiological.")],
  expl:L("Затова при ПМ се осреднява от няколко измервания.","Hence in AF one averages several measurements.")},
];
const EXP=[
 {q:L("Пусни въздуха с 10 mmHg/s при здрав 120/80. Отчетеното систолно?","Deflate at 10 mmHg/s in healthy 120/80. The measured systolic?"),
  opts:[L("По-ниско (≈111)","Lower (≈111)"),L("Същото (120)","The same (120)"),L("По-високо","Higher")],a:0,set:{"pre": "norm", "sl": {"rate": 10}},
  expl:L("Между два удара маншетът пада ≈9 mmHg → систолното се подценява (а диастолното се надценява).","Between two beats the cuff drops ≈9 mmHg → systolic is underestimated (and diastolic overestimated).")},
 {q:L("Тесен маншет на обемна мишница (130/84). Апаратът показва?","A narrow cuff on a large arm (130/84). The device shows?"),
  opts:["≈130/84",L("≈149/100 — надценява","≈149/100 — overestimates"),L("≈110/70 — подценява","≈110/70 — underestimates")],a:1,set:{"pre": "small"},
  expl:L("Тесният маншет предава по-малко налягане към артерията → по-високо отчитане.","The narrow cuff transmits less pressure to the artery → a higher reading.")},
 {q:L("Хипертония с аускултаторна празнина. Отчетеното систолно, ако си помпал достатъчно?","Hypertension with an auscultatory gap. The measured systolic if you pumped high enough?"),
  opts:["≈132","≈150",L("≈177 — над празнината","≈177 — above the gap")],a:2,set:{"pre": "gap"},
  expl:L("Истинското систолно е над тихата зона; затова помпай ≈30 mmHg над изчезване на пулса.","The true systolic is above the silent zone; pump ≈30 mmHg over pulse disappearance.")},
 {q:L("Аортна регургитация 150/45. Кое се приема за диастолно?","Aortic regurgitation 150/45. What is taken as diastolic?"),
  opts:[L("0 mmHg (фаза V)","0 mmHg (phase V)"),L("≈51 mmHg (фаза IV)","≈51 mmHg (phase IV)"),L("Не може да се измери","It cannot be measured")],a:1,set:{"pre": "ar"},
  expl:L("Тоновете не изчезват; диастолното = фаза IV (приглушаване).","The tones do not vanish; diastolic = phase IV (muffling).")},
 {q:L("Ръката виси ≈30 cm под сърцето (здрав 120/80). Показанието?","The arm hangs ≈30 cm below the heart (healthy 120/80). The reading?"),
  opts:["120/80","≈142/105 — +23 mmHg","≈97/57 — −23 mmHg"],a:1,set:{"pre": "norm", "sl": {"armH": 30}},
  expl:L("Хидростатика ≈0,77 mmHg/cm × 30 ≈ 23 mmHg нагоре.","Hydrostatics ≈0.77 mmHg/cm × 30 ≈ 23 mmHg upward.")},
];
const gl=[
 {t:L("Тонове на Коротков","Korotkoff sounds"),re:"Коротков[а-я]*",d:L("Звуци над притисната артерия: турбулентна струя и трептене на стената, когато артерията рязко се отваря при всеки удар (фази I–V).","Sounds over a compressed artery: a turbulent jet and wall vibration as the artery snaps open with each beat (phases I–V).")},
 {t:L("Систолно налягане","Systolic pressure"),re:"систолн[а-я]*",d:L("Най-високото артериално налягане (върхът на пулсовата вълна); отчита се при появата на първия тон (фаза I).","The highest arterial pressure (the pulse-wave peak); read at the onset of the first tone (phase I).")},
 {t:L("Диастолно налягане","Diastolic pressure"),re:"диастолн[а-я]*",d:L("Най-ниското артериално налягане между ударите; при възрастни се отчита при изчезване на тоновете (фаза V).","The lowest arterial pressure between beats; in adults read at the disappearance of the tones (phase V).")},
 {t:L("Фаза V на Коротков","Korotkoff phase V"),re:"фаза V|фаза пет",d:L("Изчезването на тоновете: артерията е отворена през целия цикъл, потокът е ламинарен и тих = диастолно при възрастни.","Disappearance of the tones: the artery is open through the whole cycle, flow is laminar and silent = diastolic in adults.")},
 {t:L("Аускултаторна празнина","Auscultatory gap"),re:"аускултаторн[а-я]* празнин[а-я]*",d:L("Тиха зона между систолното и диастолното при някои хипертоници; подвежда, ако маншетът не е напомпан достатъчно високо.","A silent zone between systolic and diastolic in some hypertensives; misleading if the cuff is not pumped high enough.")},
 {t:L("Пулсово налягане","Pulse pressure"),re:"пулсов[а-я]* наляган[а-я]*",d:L("Разликата систолно − диастолно (≈40 mmHg); широко при аортна регургитация, тясно при аортна стеноза.","The difference systolic − diastolic (≈40 mmHg); wide in aortic regurgitation, narrow in aortic stenosis.")},
 {t:L("Средно артериално налягане","Mean arterial pressure"),re:"средно артериалн[а-я]*|MAP",d:L("Средното налягане за един цикъл ≈ диастолно + пулсово/3 (≈93 mmHg при 120/80), защото диастолата трае по-дълго.","The average pressure over a cycle ≈ diastolic + pulse/3 (≈93 mmHg at 120/80), because diastole lasts longer.")},
 {t:L("Трансмурално налягане","Transmural pressure"),re:"трансмурал[а-я]*",d:L("Разликата между налягането в артерията и натиска отвън (маншета); артерията се отваря само когато то е положително.","The difference between the pressure inside the artery and the outside (cuff) pressure; the artery opens only when it is positive.")},
 {t:L("Хидростатично налягане","Hydrostatic pressure"),re:"хидростати[а-я]*",d:L("Налягане от теглото на кръвния стълб: ≈0,77 mmHg на всеки cm под нивото на сърцето; затова мишницата се мери на нивото на дясното предсърдие.","Pressure from the weight of the blood column: ≈0.77 mmHg per cm below heart level; hence the arm is measured at the right-atrium level.")},
 {t:L("Ширина на маншета","Cuff width"),re:"маншет[а-я]*",d:L("Правилният маншет е ≈40% от обиколката на мишницата; твърде тесен надценява, твърде широк подценява налягането.","The correct cuff is ≈40% of the arm circumference; too narrow overestimates, too wide underestimates the pressure.")},
 {t:L("Аортна регургитация","Aortic regurgitation"),re:"регургитаци[а-я]*|аортна недостатъчн[а-я]*",d:L("Непълно затваряне на аортната клапа: широко пулсово налягане и ниско диастолно; тоновете се чуват почти до 0 → диастолно = фаза IV.","Incomplete aortic-valve closure: wide pulse pressure and low diastolic; tones audible almost to 0 → diastolic = phase IV.")},
 {t:L("a. brachialis","Brachial artery"),re:"brachialis|брахиал[а-я]*",d:L("Раменната артерия в мишницата; маншетът я притиска към раменната кост, а слушалката слуша тоновете в лакътната ямка.","The artery of the upper arm; the cuff compresses it against the humerus and the stethoscope listens over the cubital fossa.")},
];
/*GEN:END*/

  // експериментите: скритите параметри (armH и др.) отиват в ev, видимите — в sl
  const EXPV = EXP.map((e, i) => { const sl = {}, hid = {}; Object.entries(e.set.sl || {}).forEach(([k, v]) => (KEYS.includes(k) ? sl : hid)[k] = v);
    const o = { pre: e.set.pre, sl }; if (Object.keys(hid).length) { EV["x" + i] = hidEv(hid); o.ev = "x" + i; } return Object.assign({}, e, { set: o }); });

  /* ===== режим „Тест“: непознат пациент; виждат се само манометърът и пулсът, чуват се тоновете.
     Студентът помпа, отваря вентила, отчита по стрелката и въвежда систолно/диастолно. Физиологията е същият модел M. ===== */
  let MODE = "learn", TS = null, LP = null, ROOT = null;
  const NPAT = 5, rnd = (a, b) => Math.round(a + Math.random() * (b - a));
  const CASES = {
    norm: { n: L("здрав възрастен", "healthy adult"), mk: () => ({ Strue: rnd(106, 134), Dtrue: rnd(66, 86), HR: rnd(60, 84) }) },
    htn: { n: L("артериална хипертония", "arterial hypertension"), mk: () => ({ Strue: rnd(152, 186), Dtrue: rnd(94, 110), HR: rnd(66, 88) }) },
    hypo: { n: L("хипотония с тахикардия", "hypotension with tachycardia"), mk: () => ({ Strue: rnd(86, 98), Dtrue: rnd(50, 62), HR: rnd(92, 108) }) },
    gap: { n: L("хипертония с аускултаторна празнина", "hypertension with an auscultatory gap"), mk: () => { const S0 = rnd(170, 190); return { Strue: S0, Dtrue: rnd(98, 108), HR: rnd(66, 80), gapLo: S0 - 46, gapHi: S0 - 26 }; } },
    ar: { n: L("аортна регургитация", "aortic regurgitation"), mk: () => ({ Strue: rnd(146, 162), Dtrue: rnd(40, 50), HR: rnd(78, 90), ar: 1 }) },
    brady: { n: L("брадикардия", "bradycardia"), mk: () => ({ Strue: rnd(116, 130), Dtrue: rnd(72, 82), HR: rnd(44, 52) }) },
    af: { n: L("предсърдно мъждене", "atrial fibrillation"), mk: () => ({ Strue: rnd(124, 140), Dtrue: rnd(78, 88), HR: rnd(88, 104), af: 1 }) }
  };
  const TXT = {
    how: L("Напомпай маншета: натискай „Помпай“, докато пулсът на a. radialis изчезне, и добави още 30 mmHg. После отвори вентила, слушай и следи стрелката. Запиши налягането при първия тон (систолно) и при изчезването на тоновете (диастолно), въведи двете числа и натисни „Провери“.",
      "Inflate the cuff: press “Pump” until the radial pulse disappears, then add 30 mmHg more. Open the valve, listen and watch the needle. Note the pressure at the first tone (systolic) and where the tones vanish (diastolic), enter both numbers and press “Check”."),
    mute: L("Не чуваш тонове? Включи звука на устройството или „Светлинен тон“.", "No tones? Turn on the device sound or the “Tone light”."),
    bad: L("Въведи две цели числа в mmHg: систолното трябва да е по-голямо от диастолното.", "Enter two whole numbers in mmHg: the systolic must be higher than the diastolic."),
    ok: L("Вярно отчитане.", "Correct reading."), no: L("Неточно отчитане.", "Inaccurate reading."),
    tru: L("Истинско", "True"), you: L("Твоето", "Yours"), err: L("грешка", "error"), dx: L("Пациентът", "The patient"),
    low: L("Напомпал си само до", "You inflated only to"), low2: L("твърде близо до систолното или под него. Помпай 30 mmHg над изчезването на пулса.", "too close to the systolic or below it. Pump 30 mmHg above the point where the pulse disappears."),
    gap: L("Тук има аускултаторна празнина: тоновете замлъкват между", "There is an auscultatory gap here: the tones go silent between"), gap2: L("и се появяват пак. При нисък маншет долната граница се взима погрешно за систолно.", "and return. With a low cuff the lower edge is mistaken for the systolic."),
    fast: L("Изпускал си с около", "You deflated at about"), fast2: L("между два удара стрелката пада с", "between two beats the needle drops by"), fast3: L("затова първият тон се хваща късно. Правилно: 2–3 mmHg/s.", "so the first tone is caught late. Correct: 2–3 mmHg/s."),
    ar: L("Аортна регургитация: тоновете се чуват почти до 0, затова за диастолно се приема приглушаването (фаза IV), тук около", "Aortic regurgitation: the tones are heard almost down to 0, so the muffling (phase IV) is taken as diastolic, here about"),
    af: L("Предсърдно мъждене: ударите са неравни по сила, затова се приема отклонение до 10 mmHg; на практика се осредняват няколко измервания.", "Atrial fibrillation: the beats vary in strength, so up to 10 mmHg is accepted; in practice several readings are averaged."),
    br: L("Брадикардия: ударите са редки, затова изпускай още по-бавно (около 2 mmHg на удар).", "Bradycardia: the beats are sparse, so deflate even more slowly (about 2 mmHg per beat)."),
    und: L("Подценено систолно обикновено значи пропуснат първи тон: изпускай по-бавно и гледай стрелката в мига на първия удар.", "An underestimated systolic usually means the first tone was missed: deflate more slowly and watch the needle at the very first tap."),
    fin: L("Край на теста. Верни отчитания:", "End of the test. Correct readings:"), of: L("от", "of"),
    pat: L("Пациент", "Patient"), right: L("Верни", "Correct"), pulse: L("Пулс на a. radialis", "Radial pulse"), felt: L("осезаем", "palpable"), nofelt: L("не се опипва", "not palpable"),
    steth: L("Слушалка", "Stethoscope"), tone: L("тон", "tone"), sil: L("тишина", "silence"), listen: L("слушай звука", "listen to the sound"),
    valve: L("Вентил", "Valve"), shut: L("затворен", "closed"), open: L("отворен", "open"), pumping: L("помпане", "inflating"),
    sysL: L("Систолно", "Systolic"), diaL: L("Диастолно", "Diastolic"), chk: L("Провери", "Check"), again: L("Нов тест", "New test"), next: L("Следващ пациент", "Next patient"),
    vOpen: L("Отвори вентила", "Open the valve"), vShut: L("Затвори вентила", "Close the valve"), lOn: L("Светлинен тон: вкл.", "Tone light: on"), lOff: L("Светлинен тон: изкл.", "Tone light: off"),
    sOn: L("Звук: вкл.", "Sound: on"), sOff: L("Звук: изкл.", "Sound: off"),
    mLearn: L("Туториал", "Tutorial"), mTest: L("Тест с пациенти", "Patient test"),
    dLearn: L("Туториал: етапите на измерването в 3D, после лаборатория, в която виждаш артерията, маншета и фазите на Коротков и можеш да пробваш грешките.", "Tutorial: the steps of the measurement in 3D, then a lab where you see the artery, the cuff and the Korotkoff phases and can try out the errors."),
    dTest: L("Тест: петима непознати пациенти. Виждаш само манометъра и пулса и чуваш тоновете — както в кабинета. Въведи отчитането си и виж оценката.", "Test: five unknown patients. You see only the manometer and the pulse and hear the tones, as in the clinic. Enter your reading and get the result."),
    rate: L("Скорост на изпускане", "Deflation rate"), snd: L("Звук", "Sound"), on: L("включен", "on"), off: L("изключен", "off")
  };
  const q$ = sel => (ROOT ? ROOT.querySelector(sel) : null);
  function tBtn() {
    const set = (k, txt) => { const b = q$('[data-ev="' + k + '"]'); if (b) b.textContent = T_(txt); };
    set("tvalve", HOLD ? TXT.vOpen : TXT.vShut); set("tlight", TS && TS.light ? TXT.lOn : TXT.lOff); set("snd", SND ? TXT.sOn : TXT.sOff);
    set("tnext", TS && TS.i + 1 >= TS.n ? TXT.again : TXT.next);
    const nx = q$('[data-ev="tnext"]'); if (nx) nx.style.display = MODE === "test" && TS && TS.done ? "" : "none";
    ["tpump", "tvalve"].forEach(k => { const b = q$('[data-ev="' + k + '"]'); if (b) b.disabled = !!(TS && TS.done); });
    const c = q$("#bpTC"); if (c) c.disabled = !!(TS && TS.done);
  }
  function tPatient() {
    const c = CASES[TS.order[TS.i]]; TS.P = Object.assign(M.params0(), c.mk(), { rate: (LP && LP.rate) || 2.5 }); TS.name = c.n;
    S.p = TS.P; if (S.s) Object.assign(S.s, M.init(TS.P), { rising: 0 }); S.t = 0; S.h = []; S.tn = []; lastRec = -1; UM = { sys: null, dia: null, marks: [] };
    HOLD = 1; Object.assign(TS, { target: 0, maxP: 0, rateS: null, done: 0, msg: "", palp: 1, beat: -9, toneT: -9, toneA: 0, uS: null, uD: null });
    ["#bpTS", "#bpTD"].forEach(k => { const e = q$(k); if (e) { e.value = ""; e.disabled = false; } }); tBtn();
  }
  function tStart() {
    const rest = Object.keys(CASES).filter(k => k !== "norm"); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), x = rest[i]; rest[i] = rest[j]; rest[j] = x; }
    TS = { i: 0, n: NPAT, order: ["norm"].concat(rest.slice(0, NPAT - 1)), ok: 0, light: TS ? TS.light : 0 }; tPatient();
  }
  function tStep(s, p, dt) {
    const P = S.p = Object.assign(TS.P, { rate: p.rate }), prev = s.Pcuff, pb = s.bi;
    s.rising = 0; Object.assign(s, M.step(s, P, dt)); s.rising = 0; S.s = s; S.t = s.t;
    if (TS.target > prev + 0.01) { s.Pcuff = Math.min(TS.target, prev + 70 * dt); if (s.Pcuff >= TS.target - 0.01) TS.target = 0; }
    else if (HOLD || TS.done) s.Pcuff = prev;
    if (s.Pcuff > TS.maxP) { TS.maxP = s.Pcuff; TS.rateS = null; }
    const d = M.derived(s, P);
    if (TS.rateS == null && prev * P.cuffK >= d.strE && s.Pcuff * P.cuffK < d.strE) TS.rateS = P.rate * (1 + 0.002 * s.Pcuff);
    if (s.bi !== pb) { TS.palp = s.Pcuff * P.cuffK < d.strE - 8 ? 1 : 0; if (TS.palp) TS.beat = s.t;
      if (s.toneAmp > 0.2) { TS.toneT = s.t; TS.toneA = s.toneAmp; thump(s.toneAmp, d.korPh === 2 ? "murmur" : d.korPh === 4 ? "muffled" : "crisp"); } }
  }
  function tCheck() {
    if (!TS || TS.done) return; const a = q$("#bpTS"), b = q$("#bpTD"), uS = a ? Math.round(+a.value) : NaN, uD = b ? Math.round(+b.value) : NaN;
    if (!(uS > 0 && uD > 0 && uS > uD && uS <= 300)) { TS.msg = "<b>" + T_(TXT.bad) + "</b>"; return; }
    const P = TS.P, mm = " " + T_(U("mmHg")), rS = P.Strue, rD = P.ar ? P.Dtrue + 8 : P.Dtrue, tol = P.af ? 10 : 6, eS = uS - rS, eD = uD - rD, ok = Math.abs(eS) <= tol && Math.abs(eD) <= tol, sg = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v);
    const out = ["<b>" + T_(ok ? TXT.ok : TXT.no) + "</b> " + T_(TXT.tru) + ": <b>" + rS + " / " + rD + "</b>" + mm + ". " + T_(TXT.you) + ": <b>" + uS + " / " + uD + "</b>" + mm + " (" + T_(TXT.err) + " " + sg(eS) + " / " + sg(eD) + "). " + T_(TXT.dx) + ": " + T_(TS.name) + "."];
    const lowCuff = TS.maxP < rS + 10;
    if (lowCuff) out.push(T_(TXT.low) + " " + Math.round(TS.maxP) + mm + " — " + T_(TXT.low2));
    if (P.gapLo > 0 && (lowCuff || !ok)) out.push(T_(TXT.gap) + " " + P.gapLo + " " + T_(L("и", "and")) + " " + P.gapHi + mm + " " + T_(TXT.gap2));
    if (TS.rateS != null && TS.rateS > 4) out.push(T_(TXT.fast) + " " + f(TS.rateS, 1) + " " + T_(U("mmHg/s")) + ": " + T_(TXT.fast2) + " ≈" + f(TS.rateS * 60 / P.HR, 0) + mm + ", " + T_(TXT.fast3));
    if (P.ar) out.push(T_(TXT.ar) + " " + rD + mm + ".");
    if (P.af) out.push(T_(TXT.af));
    if (P.HR < 55) out.push(T_(TXT.br));
    if (!ok && eS < -tol && out.length === 1) out.push(T_(TXT.und));
    if (ok) TS.ok++; TS.done = 1; TS.uS = uS; TS.uD = uD; TS.good = ok; HOLD = 1; TS.target = 0;
    if (TS.i + 1 >= TS.n) out.push("<b>" + T_(TXT.fin) + " " + TS.ok + " " + T_(TXT.of) + " " + TS.n + ".</b>");
    TS.msg = out.join("<br>"); if (a) a.disabled = true; if (b) b.disabled = true; tBtn();
  }
  function tNote() { return TS.msg || ("<b>" + T_(TXT.pat) + " " + (TS.i + 1) + " " + T_(TXT.of) + " " + TS.n + ".</b> " + T_(TXT.how) + " " + T_(TXT.mute)); }
  function tStats() {
    const mm = " " + T_(U("mmHg")), P = TS.P, rows = [[TXT.pat, (TS.i + 1) + " " + T_(TXT.of) + " " + TS.n], [TXT.right, TS.ok + " " + T_(TXT.of) + " " + (TS.i + (TS.done ? 1 : 0))],
      [TXT.valve, T_(TS.target ? TXT.pumping : HOLD ? TXT.shut : TXT.open)], [TXT.rate, f(P.rate, 1) + " " + T_(U("mmHg/s"))], [TXT.snd, T_(SND ? TXT.on : TXT.off)]];
    if (TS.done) rows.push([TXT.tru, P.Strue + " / " + (P.ar ? P.Dtrue + 8 : P.Dtrue) + mm], [TXT.you, TS.uS + " / " + TS.uD + mm]);
    return rows.map(x => [T_(x[0]), x[1]]);
  }
  function drawTest(g) {
    const s = S.s, F = "Commissioner, sans-serif", W = 640, H = 450, dim = "rgba(255,255,255,.62)", ttl = "rgba(255,255,255,.88)";
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || ttl; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    // манометър: деления през 2 mmHg, числа през 20; без цифрово показание — чете се по стрелката
    const nar = innerWidth <= 700, cx = nar ? 198 : 216, cy = nar ? 196 : 236, r = nar ? 150 : 186, GM = 300, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, A = v => a0 + (a1 - a0) * v / GM;
    if (!nar) txt(T_(TX.gau), 22, 28, 12, ttl, 600);
    g.fillStyle = "#1f2227"; g.beginPath(); g.arc(cx, cy, r + 12, 0, 6.2832); g.fill(); g.strokeStyle = "rgba(255,255,255,.3)"; g.lineWidth = 2; g.stroke();
    g.fillStyle = "#eceff3"; g.beginPath(); g.arc(cx, cy, r + 4, 0, 6.2832); g.fill();
    for (let v = 0; v <= GM; v += 2) { const a = A(v), big = v % 20 === 0, mid = v % 10 === 0, r2 = r - (big ? 17 : mid ? 12 : 7), co = Math.cos(a), si = Math.sin(a);
      g.strokeStyle = big || mid ? "#1d1d1f" : "#555a62"; g.lineWidth = big ? 2 : 1; g.beginPath(); g.moveTo(cx + co * r, cy + si * r); g.lineTo(cx + co * r2, cy + si * r2); g.stroke();
      if (big) txt(String(v), cx + co * (r - 31), cy + si * (r - 31) + 4.5, nar ? 12.5 : 13, "#1d1d1f", 600, "center"); }
    txt(T_(U("mmHg")), cx, cy + 62, 12, "#555a62", 600, "center");
    const an = A(cl(s.Pcuff, 0, GM)), co = Math.cos(an), si = Math.sin(an);
    g.strokeStyle = C.art; g.lineWidth = 2.6; g.lineCap = "round"; g.beginPath(); g.moveTo(cx - co * 26, cy - si * 26); g.lineTo(cx + co * (r - 9), cy + si * (r - 9)); g.stroke(); g.lineCap = "butt";
    g.fillStyle = "#1d1d1f"; g.beginPath(); g.arc(cx, cy, 8, 0, 6.2832); g.fill(); g.fillStyle = "#adb5bd"; g.beginPath(); g.arc(cx, cy, 3, 0, 6.2832); g.fill();
    // индикатори: пациент, пулс, слушалка, вентил — вдясно; на телефон са в редове под манометъра (вижда се само лявата част на платното)
    const kb = Math.max(0, 1 - (S.t - TS.beat) / 0.28), kt = Math.max(0, 1 - (S.t - TS.toneT) / 0.22), okc = "#74c0fc", erc = "#ff8787", P = TS.P;
    const vTxt = T_(TS.target ? TXT.pumping : HOLD ? TXT.shut : TXT.open) + (!HOLD && !TS.target ? " · " + f(P.rate, 1) + " " + T_(U("mmHg/s")) : "");
    const rows = [[TXT.pulse, T_(TS.palp ? TXT.felt : TXT.nofelt), TS.palp, C.art, TS.palp ? kb : 0], [TXT.steth, T_(TS.light ? (kt > 0 ? TXT.tone : TXT.sil) : TXT.listen), TS.light && kt > 0, C.tone, kt * (0.4 + 0.6 * TS.toneA)], [TXT.valve, vTxt, !HOLD || TS.target, C.cuff, 0]];
    const dot = (x, y, on, col, k) => { g.fillStyle = on ? col : "rgba(255,255,255,.14)"; g.beginPath(); g.arc(x, y, on ? 7 + 5 * k : 7, 0, 6.2832); g.fill(); };
    const head = T_(TXT.pat) + " " + (TS.i + 1) + " " + T_(TXT.of) + " " + TS.n, sc = T_(TXT.right) + ": " + TS.ok + " " + T_(TXT.of) + " " + (TS.i + (TS.done ? 1 : 0));
    if (nar) {
      txt(head, 14, 24, 14, "#fff", 700); txt(sc, 384, 24, 12, dim, 400, "right");
      rows.forEach((q, i) => { const y = 372 + i * 27; dot(26, y - 5, q[2], q[3], q[4] * 0.6); txt(T_(q[0]), 44, y, 12.5, dim, 600); txt(q[1], 384, y, 13.5, "#fff", 600, "right"); });
      if (TS.done) { g.fillStyle = "rgba(22,24,28,.9)"; g.fillRect(cx - 96, cy + 70, 192, 52); txt(T_(TXT.tru) + " " + P.Strue + " / " + (P.ar ? P.Dtrue + 8 : P.Dtrue), cx, cy + 90, 13.5, "#fff", 700, "center"); txt(T_(TXT.you) + " " + TS.uS + " / " + TS.uD, cx, cy + 112, 13.5, TS.good ? okc : erc, 700, "center"); }
      return;
    }
    const RX = 432; let y = 46;
    txt(head, RX, y, 17, "#fff", 700); y += 22; txt(sc, RX, y, 12, dim); y += 40;
    rows.forEach(q => { txt(T_(q[0]), RX, y, 11.5, dim, 600); y += 26; dot(RX + 12, y - 6, q[2], q[3], q[4]); txt(q[1], RX + 32, y - 1, 14, "#fff", 600); y += 40; });
    if (TS.done) { g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(RX - 10, y - 8, 208, 96);
      txt(T_(TXT.tru), RX, y + 12, 11.5, dim, 600); txt(P.Strue + " / " + (P.ar ? P.Dtrue + 8 : P.Dtrue), RX, y + 36, 22, "#fff", 700);
      txt(T_(TXT.you), RX, y + 56, 11.5, dim, 600); txt(TS.uS + " / " + TS.uD, RX, y + 80, 22, TS.good ? okc : erc, 700); }
  }
  function applyMode(m) {
    const prev = MODE; MODE = m; if (!ROOT) return; const test = m === "test", show = (el, on) => { if (el) el.style.display = on ? "" : "none"; };
    ROOT.querySelectorAll("#bpMode button").forEach(b => { const on = b.dataset.m === m; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    const dsc = q$("#bpModeD"); if (dsc) dsc.textContent = T_(test ? TXT.dTest : TXT.dLearn);
    ["newm", "pump", "hold", "sys", "dia", "cuff", "arm"].forEach(k => show(q$('[data-ev="' + k + '"]'), !test));
    ["tpump", "tvalve", "tlight"].forEach(k => show(q$('[data-ev="' + k + '"]'), test));
    show(q$("#zPre"), !test); show(q$(".stage-card"), !test); show(q$("#zN"), !test); { const fm = q$("#bpT"); if (fm) fm.style.display = test ? "flex" : "none"; } show(q$("#ex"), !test);
    const exH = q$("#ex"); if (exH && exH.previousElementSibling && exH.previousElementSibling.tagName === "H3") show(exH.previousElementSibling, !test);
    const leg = q$("#zD"); if (leg) { let e = leg.nextElementSibling; while (e) { if (e.classList && e.classList.contains("legend")) show(e, !test); e = e.nextElementSibling; } }
    const c1 = q$("#zc1"), c2 = q$("#zc2"); if (c1 && c1.children[1]) show(c1.children[1], !test); show(c2, !test);
    const sl = q$(".simlead"); show(sl, !test); { const zh = q$(".zhint"); if (zh) zh.style.visibility = test ? "hidden" : ""; const zs = q$(".zscroll"); if (zs) { zs.style.overflowX = test ? "hidden" : "auto"; if (test) zs.scrollLeft = 0; } }
    if (test) { audio(); SND = 1; if (AC && AC.state === "suspended") AC.resume(); if (!TS || (TS.done && TS.i + 1 >= TS.n) || prev !== "test") tStart(); }
    else if (prev === "test" && S.s) { S.p = full(LP || {}); Object.assign(S.s, M.init(S.p)); S.t = 0; S.h = []; S.tn = []; HOLD = 0; lastRec = -1; UM = { sys: null, dia: null, marks: [] }; }
    tBtn();
  }

  function view(main) {
    HID = HID0(); reset(M.params0()); MODE = "learn"; TS = null; ROOT = main;
    const cfg = {
      key: ID, h2: L("Измерване на артериалното налягане (метод на Коротков)", "Measuring arterial blood pressure (Korotkoff method)"),
      lead: L("Маншет на мишницата, манометър и слушалка над a. brachialis. Напомпай маншета над систолното, после бавно изпускай въздуха и слушай: първият тон е систолното налягане, изчезването на тоновете — диастолното. Опитай бързо изпускане, тесен маншет, ръка под сърцето и аускултаторна празнина.", "A cuff on the upper arm, a manometer and a stethoscope over the brachial artery. Inflate the cuff above systolic pressure, then let the air out slowly and listen: the first tone is systolic pressure, the disappearance of the tones is diastolic. Try fast deflation, a narrow cuff, an arm below the heart and an auscultatory gap."),
      ch: 450, cw: 640, speed: 2, dtmax: 0.02, hmax: 700, recdt: 0.5, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXPV,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: v.l ? T_(v.l) : "", f: v.f }])),
      init: p => reset(p),
      step(s, p, dt) {
        if (!(dt > 0)) return; LP = p; if (MODE === "test" && TS) { tStep(s, p, dt); return; }
        S.p = full(p); const prev = s.Pcuff, pb = s.bi;
        Object.assign(s, M.step(s, S.p, dt)); S.s = s; S.t = s.t;
        if (HOLD && !s.rising) s.Pcuff = prev;
        const d = M.derived(s, S.p);
        if (s.bi !== pb && s.toneAmp > 0.2) { S.tn.push({ t: s.t, pc: s.Pcuff, a: s.toneAmp, ph: d.korPh }); if (S.tn.length > 400) S.tn.shift();
          thump(s.toneAmp, d.korPh === 2 ? "murmur" : d.korPh === 4 ? "muffled" : "crisp"); }
        if (s.t - lastRec >= 0.04) { lastRec = s.t; S.h.push({ t: s.t, pc: s.Pcuff, pa: s.rising ? null : d.Part }); if (S.h.length > 1000) S.h.shift(); }
      },
      rec: () => [S.t, S.s.Pcuff],
      calc: () => null, stats: () => (MODE === "test" && TS ? tStats() : stats()), note: () => (MODE === "test" && TS ? tNote() : note()),
      draw: (g, pp, R, t) => (MODE === "test" && TS ? drawTest(g) : draw(g, pp, R, t)), plots: [],
      legend: `<span><i style="background:${C.art}"></i>${T_(L("артерия (пулсова вълна)", "artery (pulse wave)"))}</span><span><i style="background:${C.cuff}"></i>${T_(L("налягане в маншета", "cuff pressure"))}</span><span><i style="background:${C.tone};width:10px;height:10px;border-radius:50%"></i>${T_(L("тон на Коротков", "Korotkoff tone"))}</span>`
    };
    mkSim(main, cfg);
    Object.keys(EV).forEach(k => { if (EV[k].l) return; const b = main.querySelector('[data-ev="' + k + '"]'); if (b) b.remove(); });   // скритите бутони (пресети/експерименти)
    const card = main.querySelector(".card");
    if (!(window.SEC3D && SEC3D[ID]) || !card) return;
    const box = document.createElement("div");
    box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460) : `<div id="w3${ID}" style="height:460px"></div>`;
    const w3 = box.firstElementChild; card.parentNode.insertBefore(w3, card);
    const get = () => Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p, t: S.t });
    try { const stop = SEC3D[ID].mount(w3, get); if (typeof stop === "function") (window.__cleanups = window.__cleanups || []).push(stop); } catch (e) { console.error(e); }
    modeUI(main);
  }
  // превключвател „Туториал / Тест“ над симулацията + поле за отчитането (само в теста)
  function modeUI(main) {
    const card = main.querySelector("#zC") && main.querySelector("#zC").closest(".card"); if (!card || main.querySelector("#bpMode")) return;
    const bar = document.createElement("div"); bar.style.cssText = "margin:4px 0 12px";
    bar.innerHTML = '<div class="toggle" id="bpMode" role="group" style="margin:0 0 6px">' + [["learn", TXT.mLearn], ["test", TXT.mTest]].map(m => '<button type="button" data-m="' + m[0] + '" style="min-height:44px;min-width:120px;padding:0 18px;font-size:15px">' + T_(m[1]) + "</button>").join("") + '</div><p class="small" id="bpModeD" style="margin:0"></p>';
    const first = main.querySelector(".stage-card") || card; first.parentNode.insertBefore(bar, first);
    bar.querySelectorAll("button").forEach(b => { b.onclick = () => applyMode(b.dataset.m); });
    const form = document.createElement("div"); form.id = "bpT"; form.style.cssText = "display:none;margin:10px 0 4px;gap:10px 14px;flex-wrap:wrap;align-items:end";
    const inp = (id, lab) => '<label style="display:flex;flex-direction:column;gap:4px;font-size:14px;color:var(--muted)">' + T_(lab) + ', ' + T_(U("mmHg")) + '<input id="' + id + '" type="number" inputmode="numeric" min="20" max="300" step="1" autocomplete="off" style="width:132px;min-height:44px;padding:0 12px;font:inherit;font-size:18px;font-weight:600;color:var(--ink);background:var(--chip);border:1.5px solid var(--muted);border-radius:12px"></label>';
    form.innerHTML = inp("bpTS", TXT.sysL) + inp("bpTD", TXT.diaL) + '<button type="button" class="b primary" id="bpTC" style="min-height:44px">' + T_(TXT.chk) + "</button>";
    const st = main.querySelector("#zS"); st.parentNode.insertBefore(form, st);
    form.querySelector("#bpTC").onclick = tCheck; form.querySelectorAll("input").forEach(i => { i.onkeydown = e => { if (e.key === "Enter") tCheck(); }; });
    applyMode("learn");
  }
  if (typeof STAGES !== "undefined") delete STAGES[ID];
  zRegister(ID, { name: L("Измерване на артериалното налягане (метод на Коротков)", "Measuring arterial blood pressure (Korotkoff method)"), view, tests, exp: EXPV, gl, en: EN });
})();
