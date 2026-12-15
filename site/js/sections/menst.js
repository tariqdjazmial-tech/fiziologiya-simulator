/* ===== menst: Женска полова ос и менструален цикъл — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/menst/spec.json. Източник: Guyton & Hall гл. 82. Време в ДНИ; 1 s = 1 ден. */
(function () {
  "use strict";
  const ID = "menst";
  // ---------- МОДЕЛ (буквално от model-ref.js; тест: node design/tools/spec-test.mjs menst) ----------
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
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { gnrh: "#4dabf7", fsh: "#1c7ed6", lh: "#7048e8", e2: "#e64980", p4: "#d9480f", inh: "#868e96", cl: "#ff8a65", endo: "#b5525c", blood: "#c92a2a", fol: "#d6a2ad" };

  // ---------- СЪСТОЯНИЕ ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  const mkPre = (n, set, info) => ({ n, set, info });
  const PRE = {
    norm: mkPre(L("Нормален цикъл", "Normal cycle"), {}, L("28 дни: E2 ≈260, LH ≈59 IU/L на ден 14, овулация 36 h след началото на пика; ден 21: P4 ≈15, BBT +0,4 °C.", "28 days: E2 ≈260, LH ≈59 IU/L on day 14, ovulation 36 h after surge onset; day 21: P4 ≈15, BBT +0.4 °C.")),
    oc: mkPre(L("Комбиниран контрацептив", "Combined contraceptive"), { oc: 1 }, L("FSH ≈1,9, LH ≈0,1, E2 ≈15, ендометриум ≈1,2 mm; в паузата фоликул ≈8 mm и кървене от отнемане.", "FSH ≈1.9, LH ≈0.1, E2 ≈15, endometrium ≈1.2 mm; in the break a ≈8 mm follicle and a withdrawal bleed.")),
    preg: mkPre(L("Ранна бременност", "Early pregnancy"), { hcg: 1 }, L("hCG ≈36 (ден 28) → ≈5200 mIU/mL (6 седм.); жълтото тяло остава, P4 13 → 31, без менструация.", "hCG ≈36 (day 28) → ≈5200 mIU/mL (6 weeks); the corpus luteum persists, P4 13 → 31, no menses.")),
    pcos: mkPre(L("Синдром на поликистозните яйчници", "Polycystic ovary syndrome"), { andr: 70 }, L("LH ≈13,5, FSH ≈5,9 (2,3:1), андростендион ≈3, 20 фоликула до ≈10 mm, E2 ≈62; без овулация.", "LH ≈13.5, FSH ≈5.9 (2.3:1), androstenedione ≈3, 20 follicles up to ≈10 mm, E2 ≈62; no ovulation.")),
    meno: mkPre(L("Менопауза", "Menopause"), { res: 0 }, L("Без фоликули: E2 ≈8, инхибин 0, FSH ≈53, LH ≈25; ендометриумът ≈1 mm.", "No follicles: E2 ≈8, inhibin 0, FSH ≈53, LH ≈25; endometrium ≈1 mm."))
  };
  const KEYS = ["gn", "res", "andr", "oc", "hcg"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };

  // ---------- ИЗГЛЕД ----------
  const yn = v => T_(v ? L("да", "yes") : L("не", "no"));
  const SL = [
    { k: "gn", label: L("Пулсатилност на GnRH", "GnRH pulsatility"), min: 0, max: 150, step: 5, value: 100, unit: "%", hint: L("100 % ≈ 1 пулс/h; ниска при стрес и ниско тегло", "100 % ≈ 1 pulse/h; low with stress or low weight") },
    { k: "res", label: L("Яйчников резерв", "Ovarian reserve"), min: 0, max: 100, step: 5, value: 100, unit: "%", hint: L("0 % = менопауза; отразява се от AMH", "0 % = menopause; reflected by AMH") },
    { k: "andr", label: L("Андрогени / инсулинова резистентност", "Androgens / insulin resistance"), min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("70 % ≈ PCOS: LH/FSH ↑, фоликулите спират растежа", "70 % ≈ PCOS: LH/FSH ↑, follicles stop growing") },
    { k: "oc", label: L("Комбиниран контрацептив", "Combined contraceptive"), min: 0, max: 1, step: 1, value: 0, show: yn, hint: L("етинилестрадиол + прогестин, 21 + 7 дни", "ethinylestradiol + progestin, 21 + 7 days") },
    { k: "hcg", label: L("Имплантация (hCG)", "Implantation (hCG)"), min: 0, max: 1, step: 1, value: 0, show: yn, hint: L("hCG поддържа жълтото тяло", "hCG maintains the corpus luteum") }
  ];
  const TX = {
    cyc: L("Цикъл, ден", "Cycle, day"), men: L("менструация", "menses"), fol: L("фоликуларна", "follicular"), ovu: L("овулация", "ovulation"), lut: L("лутеална", "luteal"),
    hyp: L("Хипоталамус–хипофиза", "Hypothalamus–pituitary"), ova: L("Яйчник", "Ovary"), uter: L("Ендометриум", "Endometrium"),
    gnrh: L("GnRH пулсове", "GnRH pulses"), norm: L("норма за фазата", "phase norm"), dfol: L("доминантен фоликул", "dominant follicle"), clt: L("жълто тяло", "corpus luteum"),
    inh: L("инхибин A+B", "inhibin A+B"), neg: L("отрицателна ВР", "negative FB"), pos: L("положителна ВР", "positive FB"), thick: L("дебелина", "thickness"),
    prol: L("пролиферация", "proliferation"), secr: L("секреция", "secretion"), desq: L("десквамация", "desquamation"), thin: L("тънък (потиснат)", "thin (suppressed)"),
    ph1: L("фоликуларна фаза", "follicular phase"), ph2: L("пик на LH", "LH surge"), ph3: L("лутеална фаза", "luteal phase"), ph4: L("бременност", "pregnancy"),
    ph5: L("контрацептив", "contraceptive"), ph6: L("без овулация", "no ovulation"), ph7: L("менопауза", "menopause"), ph0: L("менструация", "menstruation"),
    days: L("време, дни", "time, days"), gon: L("FSH, LH (IU/L)", "FSH, LH (IU/L)"), ster: L("E2 (pg/mL), P4 ×10 (ng/mL)", "E2 (pg/mL), P4 ×10 (ng/mL)"),
    preg: L("hCG", "hCG"), none: L("няма", "none"), day: L("ден", "day"), bbt: L("BBT", "BBT"), noneF: L("няма фоликул", "no follicle")
  };
  const phName = d => T_(TX["ph" + d.ph]);
  const RG = {  // норма [FSH lo,hi, LH lo,hi] по фаза на нормален цикъл
    f: [3, 10, 2, 15], m: [4, 25, 20, 70], l: [1.5, 7, 1, 15]
  };
  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W = 640, H = 420;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const W2 = "rgba(255,255,255,.9)", W6 = "rgba(255,255,255,.65)";
    // --- лента на цикъла ---
    const N = Math.max(28, Math.min(60, d.day)), bx = 70, bw = 556, by = 24, bh = 20, dw = bw / N;
    txt(T_(TX.cyc), 10, by + 14, 11.5, W2, 600);
    const seg = (a, b, col, name) => { g.globalAlpha = .55; g.fillStyle = col; g.fillRect(bx + (a - 1) * dw, by, (b - a + 1) * dw - 1, bh); g.globalAlpha = 1;
      if (name) txt(T_(name), bx + (a - 1) * dw + (b - a + 1) * dw / 2, by + bh + 13, 10.5, W6, 400, "center"); };
    seg(1, 5, C.blood, TX.men); seg(6, 13, C.fsh, TX.fol); seg(14, 14, C.lh, null); seg(15, N, C.cl, TX.lut);
    txt(T_(TX.ovu), bx + 13.5 * dw, by - 4, 10.5, C.lh, 600, "center");
    g.fillStyle = "rgba(255,255,255,.8)";
    for (let i = 1; i <= N; i++) if (i === 1 || i % 7 === 0 || i === 14) txt(i + "", bx + (i - .5) * dw, by + 14, 10, "#fff", 600, "center");
    const mx = bx + Math.min(N, s.cday + 1) * dw - dw * (1 - (s.cday % 1)) + dw * .0;
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(mx, by + bh + 2); g.lineTo(mx - 6, by + bh + 12); g.lineTo(mx + 6, by + bh + 12); g.closePath(); g.fill();
    g.fillRect(mx - 1, by - 3, 2, bh + 6);
    txt(T_(TX.day) + " " + d.day + " · " + phName(d), bx + bw, by + bh + 28, 11.5, W2, 600, "right");
    // --- колони ---
    const cw = 200, cy = 88, chh = 322, xs = [8, 222, 436];
    xs.forEach((x, i) => { g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(x, cy, cw, chh); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(x, cy, cw, chh); });
    txt(T_(TX.hyp), xs[0] + 8, cy + 17, 12, W2, 700); txt(T_(TX.ova), xs[1] + 8, cy + 17, 12, W2, 700); txt(T_(TX.uter), xs[2] + 8, cy + 17, 12, W2, 700);
    const bar = (x, y, name, v, vmax, col, vt, lo, hi) => {
      txt(T_(name), x, y, 11, "rgba(255,255,255,.8)"); txt(vt, x + 184, y, 12, "#fff", 700, "right");
      g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(x, y + 5, 184, 11);
      if (lo != null) { g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(x + Math.min(1, lo / vmax) * 184, y + 2, Math.max(2, (Math.min(hi, vmax) - lo) / vmax * 184), 17); }
      g.fillStyle = col; g.fillRect(x, y + 5, Math.max(1, Math.min(1, v / vmax) * 184), 11); };
    // 1) хипоталамус–хипофиза
    const x0 = xs[0] + 8, ph = d.day <= 12 ? RG.f : d.day <= 15 ? RG.m : RG.l, nrm = P.oc || P.res <= 0 || P.andr > 0 ? null : ph;
    txt(T_(TX.gnrh) + " · " + f(d.gnf, 2) + " /h", x0, cy + 40, 11, C.gnrh, 600);
    g.strokeStyle = "rgba(255,255,255,.25)"; g.beginPath(); g.moveTo(x0, cy + 62); g.lineTo(x0 + 184, cy + 62); g.stroke();
    const per = d.gnf > 0.02 ? 184 / (d.gnf * 6) : 1e9, ph0 = (t * 22) % 184;  // 6 h на ширина
    g.fillStyle = C.gnrh;
    for (let k = -1; k < 12 && per < 1e8; k++) { const px = x0 + ((k * per + (ph0 % per)) % 184 + 184) % 184, hh = 14; g.fillRect(px - 1.5, cy + 62 - hh, 3, hh); }
    bar(x0, cy + 96, "FSH", s.FSH, 60, C.fsh, f(s.FSH, 1) + " IU/L", nrm && nrm[0], nrm && nrm[1]);
    bar(x0, cy + 138, "LH", s.LH, 80, C.lh, f(s.LH, 1) + " IU/L", nrm && nrm[2], nrm && nrm[3]);
    txt(nrm ? T_(TX.norm) + ": " + nrm[0] + "–" + nrm[1] + " · " + nrm[2] + "–" + nrm[3] : "", x0, cy + 174, 10.5, W6);
    txt("LH/FSH " + f(d.LHFSH, 1), x0, cy + 190, 11, W2, 600);
    // обратни връзки: пунктир от яйчника към хипофизата
    const posF = s.E2 > P.E2thr && s.P4 < 2 && !P.oc;
    const fb = (y, col, lab, v, vmax) => { const w = 1 + 3 * Math.min(1, v / vmax); g.setLineDash([6, 4]); g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(xs[1] + 4, y); g.lineTo(xs[0] + cw - 2, y); g.stroke(); g.setLineDash([]);
      g.fillStyle = col; g.beginPath(); g.moveTo(xs[0] + cw - 2, y); g.lineTo(xs[0] + cw + 5, y - 4); g.lineTo(xs[0] + cw + 5, y + 4); g.closePath(); g.fill(); txt(lab, x0, y - 5, 10.5, col, 600); };
    fb(cy + 222, C.e2, "E2 " + (posF ? "(+) " + T_(TX.pos) : "(−) " + T_(TX.neg)), s.E2, 300);
    fb(cy + 256, C.p4, "P4 (−) " + T_(TX.neg), s.P4, 15);
    fb(cy + 284, C.inh, T_(TX.inh) + " (−)", s.InhA + s.InhB, 100);
    // 2) яйчник
    const x1 = xs[1] + 8, ccx = xs[1] + 54, ccy = cy + 76;
    g.strokeStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.arc(ccx, ccy, 48, 0, 7); g.stroke();
    if (s.Dfol > 0.5) { const r = Math.max(2, s.Dfol / 24 * 46); g.fillStyle = C.fol; g.globalAlpha = .85; g.beginPath(); g.arc(ccx, ccy, r, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = C.e2; g.lineWidth = 2; g.stroke();
      g.fillStyle = "#16181c"; g.beginPath(); g.arc(ccx, ccy, r * .45, 0, 7); g.fill(); }
    if (s.CL > 0.03) { const r = 6 + 24 * s.CL; g.fillStyle = C.cl; g.beginPath(); g.arc(ccx + 28, ccy + 22, r, 0, 7); g.fill(); g.strokeStyle = C.p4; g.lineWidth = 2; g.stroke(); }
    txt(s.CL > 0.03 ? T_(TX.clt) : s.Dfol > 0.5 ? T_(TX.dfol) : T_(TX.noneF), xs[1] + 112, cy + 52, 11, W2, 600);
    txt(f(s.Dfol, 1) + " mm", xs[1] + 112, cy + 74, 18, C.fol, 700);
    txt(s.ageCL >= 0 ? T_(L("жълто тяло, ден", "corpus luteum, day")) + " " + f(s.ageCL + 1, 0) : "", xs[1] + 112, cy + 92, 10.5, C.cl, 600);
    bar(x1, cy + 150, "E2", s.E2, 400, C.e2, f(s.E2, 0) + " pg/mL", 40, 250);
    bar(x1, cy + 192, "P4", s.P4, 25, C.p4, f(s.P4, 1) + " ng/mL", 0.3, 1.5);
    bar(x1, cy + 234, T_(TX.inh), s.InhA + s.InhB, 120, C.inh, f(s.InhA + s.InhB, 0) + " pg/mL", 20, 90);
    txt("hCG " + (s.hCG > 0 ? (s.hCG >= 1000 ? f(s.hCG / 1000, 1) + " ×1000" : f(s.hCG, 0)) + " mIU/mL" : "—"), x1, cy + 314, 12, s.hCG > 0 ? C.blood : W6, 700);
    // 3) ендометриум
    const x2 = xs[2] + 8, ey = cy + 150;
    g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(x2, ey - 62, 70, 64);
    const eh = s.endo / 8 * 60; g.fillStyle = C.endo; g.fillRect(x2, ey + 2 - eh, 70, eh);
    if (s.shed > 0) { g.fillStyle = C.blood; for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(x2 + 8 + (k * 9) % 56, ey + 4 - eh + 4 + ((k * 13 + t * 12) % 14), 2, 0, 7); g.fill(); } }
    txt(f(s.endo, 1) + " mm", x2 + 80, cy + 76, 18, "#e599a6", 700);
    const eph = s.shed > 0 ? TX.desq : P.oc ? TX.thin : s.P4 > 3 ? TX.secr : TX.prol;
    txt(T_(eph), x2 + 80, cy + 94, 11, W2, 600); txt(T_(TX.thick), x2 + 80, cy + 56, 10.5, W6);
    if (s.shed > 0) txt(T_(L("кървене", "bleeding")) + " " + f(d.flow, 0) + " mL/" + T_(TX.day), x2, cy + 38, 10.5, C.blood, 600);
    bar(x2, cy + 194, "BBT", s.BBT - 36, 1, C.p4, f(s.BBT, 2) + " °C", 0.4 - 0.4 + 0.3, 0.5);
    txt(T_(L("+0,3…0,5 °C след овулацията", "+0.3…0.5 °C after ovulation")), x2, cy + 226, 10.5, W6);
    txt(T_(L("Пролиферация: E2 · секреция: P4", "Proliferation: E2 · secretion: P4")), x2, cy + 296, 10.5, W6);
  }
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    const dd = T_(L("дни", "days"));
    return [[L("Ден от цикъла", "Cycle day"), d.day + ""], [L("Фаза", "Phase"), phName(d)],
      [L("Дължина на последния цикъл", "Last cycle length"), s.nMen > 0 ? f(s.lenLast, 0) + " " + dd : "—"],
      [L("Ден на пика на LH", "Day of LH peak"), s.nMen > 0 ? f(s.lhPkDay, 0) + " (" + f(s.lhPk, 0) + " IU/L)" : "—"],
      [L("E2 пик", "E2 peak"), s.nMen > 0 ? f(s.e2Pk, 0) + " pg/mL" : "—"], [L("P4 в средата на лутеалната фаза", "Mid-luteal P4"), s.p4Mid > 0 ? f(s.p4Mid, 1) + " ng/mL" : "—"],
      ["FSH / LH", f(s.FSH, 1) + " / " + f(s.LH, 1) + " IU/L"], ["E2 / P4", f(s.E2, 0) + " pg/mL / " + f(s.P4, 1) + " ng/mL"],
      [L("Ендометриум", "Endometrium"), f(s.endo, 1) + " mm"], [L("Овулации", "Ovulations"), s.nOv + ""]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (P.res <= 0) return T_(L("Менопауза: без фоликули няма E2 и инхибин, отрицателната обратна връзка изчезва — FSH и LH са високи.", "Menopause: without follicles there is no E2 or inhibin, negative feedback is gone — FSH and LH are high."));
    if (s.hCG >= 5) return T_(L("Бременност: hCG поддържа жълтото тяло, P4 остава висок и менструация няма.", "Pregnancy: hCG sustains the corpus luteum, P4 stays high and there is no menstruation."));
    if (P.oc) return T_(L("Контрацептив: постоянната отрицателна обратна връзка държи FSH под прага за набиране и прогестинът блокира пика на LH — без овулация.", "Contraceptive: constant negative feedback keeps FSH below the recruitment threshold and the progestin blocks the LH surge — no ovulation."));
    if (P.gn < 50) return T_(L("Бавни пулсове на GnRH: FSH, LH и E2 са ниски, фоликулът не расте — хипоталамусна аменорея.", "Slow GnRH pulses: FSH, LH and E2 are low, the follicle does not grow — hypothalamic amenorrhoea."));
    if (P.andr >= 40) return T_(L("Високи андрогени (PCOS): LH над FSH, много малки фоликули и липса на овулация.", "High androgens (PCOS): LH above FSH, many small follicles and no ovulation."));
    if (d.ph === 0) return T_(L("Менструация: P4 и E2 са паднали, функционалният слой на ендометриума се отлепва.", "Menstruation: P4 and E2 have fallen and the functional endometrium is shed."));
    if (d.ph === 2) return T_(L("Положителна обратна връзка: E2 > 200 pg/mL за ≈40 h → пик на LH → овулация след ≈36 h.", "Positive feedback: E2 > 200 pg/mL for ≈40 h → LH surge → ovulation after ≈36 h."));
    if (d.ph === 3) return T_(L("Лутеална фаза: жълтото тяло отделя P4 и E2; те и инхибин A потискат FSH и LH, а ендометриумът става секреторен.", "Luteal phase: the corpus luteum makes P4 and E2; with inhibin A they suppress FSH and LH, and the endometrium turns secretory."));
    return T_(L("Фоликуларна фаза: FSH набира фоликули, доминантният расте и E2 покачва ендометриума; E2 и инхибин B потискат FSH.", "Follicular phase: FSH recruits follicles, the dominant one grows and E2 thickens the endometrium; E2 and inhibin B suppress FSH."));
  }
  const win = h => { const T = Math.max(56, Math.ceil((h.length ? h[h.length - 1][0] : 0) / 7) * 7); return [T - 56, T]; };
  const plots = [
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0, ymax: Math.max(70, Math.ceil(Math.max(...h.map(a => a[1]), ...h.map(a => a[2])) / 10) * 10), xlabel: T_(TX.days), ylabel: T_(TX.gon),
        series: [{ x, y: h.map(a => a[1]), color: C.fsh, width: 2.2 }, { x, y: h.map(a => a[2]), color: C.lh, width: 2.2 }] }; } },
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0, ymax: Math.max(300, Math.ceil(Math.max(...h.map(a => a[3])) / 100) * 100), xlabel: T_(TX.days), ylabel: T_(TX.ster),
        hlines: [{ y: 200, color: C.grey || "#868e96", label: "200" }],
        series: [{ x, y: h.map(a => a[3]), color: C.e2, width: 2.2 }, { x, y: h.map(a => a[4] * 10), color: C.p4, width: 2.2 }, { x, y: h.map(a => a[5] * 30), color: C.endo, width: 1.6, dash: [5, 3] }] }; } }
  ];
  /*GEN:BEGIN*/
const tests=[
 {q:L("Кой ден е ден 1 на цикъла?","Which day is day 1 of the cycle?"),
  opts:[L("Денят на овулацията","The day of ovulation"),L("Първият ден на менструацията","The first day of menses"),L("Денят на пика на LH","The day of the LH surge"),L("Денят след менструацията","The day after menses")],a:1,lvl:"R",stg:1,
  why:[L("Овулацията е около ден 14.","Ovulation is around day 14."),
   L("Вярно: броим от първия ден на кървенето.","Correct: we count from the first day of bleeding."),
   L("Пикът на LH е в средата на цикъла.","The LH surge is in mid-cycle."),
   L("Броим от кървенето, не след него.","We count from the bleeding, not after it.")],
  expl:L("G&H гл. 82.","G&H ch. 82.")},
 {q:L("Как трябва да се отделя GnRH, за да поддържа FSH и LH?","How must GnRH be released to sustain FSH and LH?"),
  opts:[L("На пулсове, от ≈1/h до ≈1 на 3–4 h","In pulses, from ≈1/h to ≈1 per 3–4 h"),L("Непрекъснато","Continuously"),L("Веднъж месечно","Once a month"),L("Само в сън","Only in sleep")],a:0,lvl:"R",stg:2,
  why:[L("Вярно: пулсовете пазят рецепторите, честотата им определя FSH/LH.","Correct: pulses keep receptors responsive; their frequency sets FSH/LH."),
   L("Непрекъснатият GnRH десенсибилизира рецепторите и спира оста.","Continuous GnRH desensitises the receptors and stops the axis."),
   L("Веднъж месечно е само пикът на LH.","Only the LH surge is monthly."),
   L("Пулсовете вървят денонощно.","Pulses run day and night.")],
  expl:L("Агонистите на GnRH спират оста.","GnRH agonists stop the axis.")},
 {q:L("Защо обикновено зрее само един фоликул?","Why does usually only one follicle mature?"),
  opts:[L("LH убива останалите","LH kills the others"),L("Яйчникът има един фоликул месечно","The ovary has one follicle a month"),L("FSH пада, а доминантният има най-много рецептори","FSH falls, and the dominant one has the most receptors"),L("Прогестеронът спира другите","Progesterone stops the others")],a:2,lvl:"U",stg:3,
  why:[L("Малките атрезират от липса на FSH, не от LH.","Small ones die for lack of FSH, not from LH."),
   L("Набира се кохорта, само един овулира.","A cohort is recruited; only one ovulates."),
   L("Вярно: E2 и инхибин B свалят FSH (≈9 → ≈4) и оцелява най-чувствителният.","Correct: E2 and inhibin B lower FSH (≈9 → ≈4) and the most sensitive survives."),
   L("Преди овулацията P4 е под 1 ng/mL.","Before ovulation P4 is below 1 ng/mL.")],
  expl:L("Изборът: ≈9–10 mm, ден ≈6.","Selection: ≈9–10 mm, day ≈6.")},
 {q:L("Теката има LH рецептори, но няма ароматаза. Какво следва?","The theca has LH receptors but no aromatase. What follows?"),
  opts:[L("Прави естрадиол директно","It makes estradiol directly"),L("Прави само инхибин","It makes only inhibin"),L("Секретира FSH","It secretes FSH"),L("Прави андростендион, който гранулозата (FSH) превръща в E2","It makes androstenedione, which the granulosa (FSH) turns into E2")],a:3,lvl:"U",stg:4,
  why:[L("Без ароматаза андрогенът не става естроген.","Without aromatase androgen cannot become estrogen."),
   L("Инхибинът е главно от гранулозата.","Inhibin comes mainly from the granulosa."),
   L("FSH е хормон на хипофизата.","FSH is a pituitary hormone."),
   L("Вярно: двуклетъчен модел — LH дава субстрата, FSH ароматазата.","Correct: two-cell model — LH supplies substrate, FSH aromatase.")],
  expl:L("PCOS: андростендион ≈3 ng/mL.","PCOS: androstenedione ≈3 ng/mL.")},
 {q:L("Кое превключва естрадиола към положителна обратна връзка?","What switches estradiol to positive feedback?"),
  opts:[L("E2 под 50 pg/mL","E2 below 50 pg/mL"),L("E2 над ≈200 pg/mL за 36–50 h","E2 above ≈200 pg/mL for 36–50 h"),L("Висок прогестерон","High progesterone"),L("Висок инхибин B","High inhibin B")],a:1,lvl:"U",stg:4,
  why:[L("Ниският E2 само потиска.","Low E2 only suppresses."),
   L("Вярно: високият траен E2 сенсибилизира хипоталамуса и хипофизата.","Correct: high sustained E2 sensitises the hypothalamus and pituitary."),
   L("P4 над ≈2 ng/mL блокира пика.","P4 above ≈2 ng/mL blocks the surge."),
   L("Инхибин B потиска само FSH.","Inhibin B suppresses only FSH.")],
  expl:L("Модел: E2 >200 от ден 10,7.","Model: E2 >200 from day 10.7.")},
 {q:L("Кога настъпва овулацията спрямо пика на LH?","When does ovulation occur relative to the LH surge?"),
  opts:[L("≈7 дни след пика","≈7 days after the peak"),L("Преди пика","Before the surge"),L("≈36 h след началото (≈16 h след върха)","≈36 h after onset (≈16 h after the peak)"),L("С менструацията","With menses")],a:2,lvl:"R",stg:5,
  why:[L("Седем дни след овулацията е лутеалната фаза.","Seven days after ovulation is the luteal phase."),
   L("Без пик фоликулът не се разкъсва.","Without a surge the follicle does not rupture."),
   L("Вярно: LH задейства протеази, които разкъсват стената.","Correct: LH activates proteases that rupture the wall."),
   L("Менструацията е ≈14 дни след овулацията.","Menses is ≈14 days after ovulation.")],
  expl:L("G&H: ≈16 h от върха.","G&H: ≈16 h from the peak.")},
 {q:L("Тест за LH в урина е положителен сутринта на ден 13. Кога е най-подходящо за зачеване?","A urine LH test is positive on the morning of day 13. When is conception most likely?"),
  opts:[L("Днес и следващите ≈1–1,5 дни","Today and over the next ≈1–1.5 days"),L("След 7 дни","In 7 days"),L("Овулацията е била преди 3 дни","Ovulation was 3 days ago"),L("Това е бременност","It means pregnancy")],a:0,lvl:"A",stg:5,
  why:[L("Вярно: овулацията идва ≈1–1,5 дни след началото на пика.","Correct: ovulation follows ≈1–1.5 days after surge onset."),
   L("След 7 дни ооцитът е загинал.","In 7 days the oocyte is dead."),
   L("Положителен тест значи, че пикът тече сега.","A positive test means the surge is on now."),
   L("Тестът мери LH, не hCG.","The test measures LH, not hCG.")],
  expl:L("Сперматозоидите живеят дни.","Sperm live for days.")},
 {q:L("Бегачка с ИТМ 17 е без менструация 6 месеца: FSH 3,7, LH 2, E2 20. Къде е проблемът?","A runner with BMI 17 has had no menses for 6 months: FSH 3.7, LH 2, E2 20. Where is the problem?"),
  opts:[L("Яйчникът: изчерпан резерв","Ovary: depleted reserve"),"PCOS",L("Бременност","Pregnancy"),L("Хипоталамусът: слаби пулсове GnRH","Hypothalamus: weak GnRH pulses")],a:3,lvl:"U",stg:2,
  why:[L("При изчерпан резерв FSH е над 40.","With depleted reserve FSH is above 40."),
   L("При PCOS LH/FSH е над 2.","In PCOS LH/FSH is above 2."),
   L("При бременност hCG и P4 са високи.","In pregnancy hCG and P4 are high."),
   L("Вярно: енергийният дефицит забавя GnRH; всичко е ниско.","Correct: energy deficit slows GnRH; everything is low.")],
  expl:L("Мери се и пролактин.","Prolactin is measured too.")},
 {q:L("При PCOS без овулация (E2 ≈60 pg/mL) защо расте рискът от хиперплазия на ендометриума?","In anovulatory PCOS (E2 ≈60 pg/mL), why does the risk of endometrial hyperplasia rise?"),
  opts:[L("FSH го удебелява","FSH thickens it"),L("E2 го стимулира без P4 и без отлепване","E2 stimulates it without P4 or shedding"),L("Андрогените дават менструация","Androgens cause menses"),L("P4 е висок","P4 is high")],a:1,lvl:"A",stg:6,
  why:[L("FSH не действа на ендометриума.","FSH does not act on the endometrium."),
   L("Вярно: без жълто тяло няма P4 и менструация — слоят само расте.","Correct: without a corpus luteum there is no P4 or menses — the layer only grows."),
   L("Кървенето идва от спад на P4.","Bleeding follows a fall in P4."),
   L("Без овулация P4 е под 1 ng/mL.","Without ovulation P4 is below 1 ng/mL.")],
  expl:L("Дава се прогестин или ОК.","A progestin or the pill is given.")},
 {q:L("Жена пие комбиниран контрацептив 21 дни + 7 пауза. Какво е кървенето в паузата?","A woman takes a combined pill 21 days + 7 off. What is the bleeding in the break?"),
  opts:[L("Менструация след овулация","Menses after ovulation"),L("Знак за бременност","A sign of pregnancy"),L("От отнемане, без овулация","A withdrawal bleed, no ovulation"),L("От пика на LH","From the LH surge")],a:2,lvl:"A",stg:7,
  why:[L("Без овулация няма истинска менструация.","Without ovulation there is no true menses."),
   L("Кървенето в паузата е очаквано.","Bleeding in the break is expected."),
   L("Вярно: FSH ≈2 не набира фоликул, прогестинът блокира пика.","Correct: FSH ≈2 recruits no follicle; the progestin blocks the surge."),
   L("На хапчето пик на LH няма.","On the pill there is no LH surge.")],
  expl:L("В паузата фоликул ≈8 mm.","In the break a ≈8 mm follicle.")},
 {q:L("Менструацията закъснява, BBT остава +0,4 °C, P4 ≈13 ng/mL. Кое поддържа жълтото тяло?","Menses is late, BBT stays +0.4 °C, P4 ≈13 ng/mL. What maintains the corpus luteum?"),
  opts:["FSH",L("Пролактин","Prolactin"),L("Плацентарен естрадиол","Placental estradiol"),L("hCG чрез LH рецептора","hCG via the LH receptor")],a:3,lvl:"A",stg:7,
  why:[L("FSH е потиснат.","FSH is suppressed."),
   L("Пролактинът не спасява човешкото жълто тяло.","Prolactin does not rescue the human corpus luteum."),
   L("Плацентата поема след 7–9 седмица.","The placenta takes over after week 7–9."),
   L("Вярно: hCG идва ≈8 дни след овулацията и спасява жълтото тяло.","Correct: hCG appears ≈8 days after ovulation and rescues it.")],
  expl:L("Модел: hCG ≈36 на ден 28.","Model: hCG ≈36 on day 28.")},
 {q:L("Жена на 52 г. е без менструация от 14 месеца, с горещи вълни. Какво очакваш?","A 52-year-old woman has had no menses for 14 months and has hot flushes. What do you expect?"),
  opts:[L("FSH >40, E2 <30, инхибин B ≈0","FSH >40, E2 <30, inhibin B ≈0"),L("Нисък FSH, висок E2","Low FSH, high E2"),"LH/FSH >2",L("Висок P4","High P4")],a:0,lvl:"A",stg:7,
  why:[L("Вярно: без фоликули няма E2 и инхибин и FSH расте.","Correct: without follicles there is no E2 or inhibin, and FSH rises."),
   L("Висок E2 не пасва на изчерпан яйчник.","High E2 does not fit an exhausted ovary."),
   L("Това е профилът на PCOS.","That is the PCOS profile."),
   L("Без овулация P4 е нисък.","Without ovulation P4 is low.")],
  expl:L("Модел: FSH ≈53, E2 ≈8.","Model: FSH ≈53, E2 ≈8.")},
];
const EXP=[
 {q:L("Нормален цикъл: какво предхожда пика на LH?","Normal cycle: what precedes the LH surge?"),
  opts:[L("≈40 h с E2 над 200 pg/mL","≈40 h of E2 above 200 pg/mL"),L("спад на E2","a fall in E2"),L("покачване на P4","a rise in P4")],a:0,set:{"pre": "norm", "sl": {}},
  expl:L("E2 >200 от ден 10,7; пик на ден 12,3–13,2 (LH ≈59); овулация на ден 13,8.","E2 >200 from day 10.7; surge on day 12.3–13.2 (LH ≈59); ovulation on day 13.8.")},
 {q:L("Контрацептив: има ли овулация?","Pill: is there ovulation?"),
  opts:[L("да, на ден 14","yes, on day 14"),L("не; кървенето е от отнемане","no; the bleed is a withdrawal bleed"),L("няма и кървене","there is no bleed either")],a:1,set:{"pre": "oc", "sl": {}},
  expl:L("FSH ≈1,9, LH ≈0,1; кървене на ден 23; в паузата фоликулът стига ≈8 mm.","FSH ≈1.9, LH ≈0.1; bleeding on day 23; in the break the follicle reaches ≈8 mm.")},
 {q:L("Имплантация: какво става след ден 26?","Implantation: what happens after day 26?"),
  opts:[L("P4 остава >10, менструация няма","P4 stays >10, no menses"),L("P4 пада, идва менструация","P4 falls, menses follows"),L("FSH се покачва","FSH rises")],a:0,set:{"pre": "preg", "sl": {}},
  expl:L("hCG ≈36 на ден 28, ≈5200 на 6 седм.; P4 ≈13 → 26 ng/mL.","hCG ≈36 on day 28, ≈5200 at 6 weeks; P4 ≈13 → 26 ng/mL.")},
 {q:L("GnRH 30 %: какво става?","GnRH 30 %: what happens?"),
  opts:[L("FSH над 40","FSH above 40"),"LH/FSH > 2",L("FSH, LH, E2 падат — няма цикъл","FSH, LH, E2 fall — no cycle")],a:2,set:{"pre": "norm", "sl": {"gn": 30}},
  expl:L("FSH ≈3,7, LH ≈2, E2 ≈20; фоликул ≈3 mm, ендометриум ≈1,7 mm.","FSH ≈3.7, LH ≈2, E2 ≈20; follicle ≈3 mm.")},
 {q:L("Резерв 30 %: как се мени цикълът?","Reserve 30 %: how does the cycle change?"),
  opts:[L("удължава се до 35 дни","it lengthens to 35 days"),L("скъсява се до ≈25 дни","it shortens to ≈25 days"),L("спира веднага","it stops at once")],a:1,set:{"pre": "norm", "sl": {"res": 30}},
  expl:L("Малко инхибин B → FSH на ден 3 ≈14; пикът е на ден 11, цикълът ≈25 дни.","Little inhibin B → day-3 FSH ≈14; surge on day 11, cycle ≈25 days.")},
];
const gl=[
 {t:"GnRH",re:"GnRH|гонадолиберин[а-я]*",d:L("Пулсов хормон на хипоталамуса.","Pulsatile hypothalamic hormone.")},
 {t:"FSH",re:"FSH|фоликулостимулиращ[а-я]*",d:L("Набира фоликули, включва ароматазата.","Recruits follicles, switches on aromatase.")},
 {t:"LH",re:"LH|лутеинизиращ[а-я]*",d:L("Андрогени в теката; пикът му дава овулация.","Theca androgens; its surge causes ovulation.")},
 {t:L("Естрадиол","Estradiol"),re:"естрадиол[а-я]*",d:L("Естроген на фоликула; пролиферация, пик на LH.","Follicular estrogen; proliferation, LH surge.")},
 {t:L("Прогестерон","Progesterone"),re:"прогестерон[а-я]*",d:L("От жълтото тяло; секреция, по-висока BBT.","From the corpus luteum; secretion, higher BBT.")},
 {t:L("Инхибин","Inhibin"),re:"инхибин[а-я]*",d:L("Потиска само FSH (A — жълто тяло, B — гранулоза).","Suppresses only FSH (A — corpus luteum, B — granulosa).")},
 {t:L("Двуклетъчен модел","Two-cell model"),re:"двуклетъч[а-я]* модел[а-я]*",d:L("Тека (LH) → андростендион → гранулоза (FSH) → E2.","Theca (LH) → androstenedione → granulosa (FSH) → E2.")},
 {t:L("Жълто тяло","Corpus luteum"),re:"жълт[а-я]* т[ея]л[а-я]*",d:L("Лутеинизиран фоликул; ≈14 дни P4.","Luteinised follicle; P4 for ≈14 days.")},
 {t:"hCG",re:"hCG|хорионгонадотропин[а-я]*",d:L("От трофобласта; спасява жълтото тяло.","From the trophoblast; rescues the corpus luteum.")},
 {t:L("Синдром на поликистозните яйчници","Polycystic ovary syndrome"),re:"поликистозн[а-я]*|PCOS",d:L("Хиперандрогенизъм, ановулация, ≥20 фоликула в яйчник.","Hyperandrogenism, anovulation, ≥20 follicles per ovary.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0;
    const cfg = {
      key: ID, h2: L("Женска полова ос и менструален цикъл", "Female reproductive axis and the menstrual cycle"),
      lead: L("Обратните връзки между хипоталамуса, хипофизата и яйчника пораждат 28-дневния цикъл. 1 s = 1 ден. Пунктирът е обратната връзка: E2 първо потиска FSH, а над 200 pg/mL за ≈40 h предизвиква пика на LH.", "Feedback between the hypothalamus, pituitary and ovary generates the 28-day cycle. 1 s = 1 day. Dashed lines are feedback: E2 first suppresses FSH, then above 200 pg/mL for ≈40 h it triggers the LH surge."),
      ch: 420, cw: 640, speed: 1, dtmax: 0.02, hmax: 1000, recdt: 0.25, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP, plots,
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); M.step(s, S.p, dt); S.s = s; S.t += dt; },
      rec: (s, p, t) => [t, S.s.FSH, S.s.LH, S.s.E2, S.s.P4, S.s.endo],
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: `<span><i style="background:${C.gnrh}"></i>GnRH</span><span><i style="background:${C.fsh}"></i>FSH</span><span><i style="background:${C.lh}"></i>LH</span><span><i style="background:${C.e2}"></i>${T_(L("естрадиол", "estradiol"))}</span><span><i style="background:${C.p4}"></i>${T_(L("прогестерон ×10", "progesterone ×10"))}</span><span><i style="background:${C.inh}"></i>${T_(L("инхибин", "inhibin"))}</span><span><i style="background:${C.endo}"></i>${T_(L("ендометриум ×30", "endometrium ×30"))}</span>`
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
  zRegister(ID, { name: L("Женска полова ос и менструален цикъл", "Female reproductive axis and the menstrual cycle"), view, tests, exp: EXP, gl, en: EN });
})();
