/* ===== gisec: Секреция и регулация: гастрин, секретин, CCK — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/gisec/spec.json. Източници: Guyton & Hall гл. 64–65. Време: минути; 1 s = 6 min. */
(function () {
  "use strict";
  const ID = "gisec";
const sg=(x,x0,w)=>1/(1+Math.exp((x-x0)/w));          // 1 при x << x0
const pos=x=>x>0?x:0;
// pH на разтвор: A mmol киселина (титруема), буфер Bt mmol с pKa, обем V L → решава V·h + Bt·h/(h+Ka) = A (h в mmol/L)
const phBuf=(A,Bt,pKa,V,lo,hi)=>{if(A<=0)return hi;const Ka=Math.pow(10,3-pKa),b=V*Ka+Bt-A,h=(-b+Math.sqrt(b*b+4*V*A*Ka))/(2*V);
 return Math.min(hi,Math.max(lo,3-Math.log10(Math.max(1e-9,h))))};
const M={
params0:()=>({ppi:0,h2b:0,atr:0,gtum:0,pm:100,
 vgs:100,dsst:100,gcm:100,dB:100,mealV:500,mealP:30,mealF:25,m0:0,c0:0,
 MAO:30,Kx:13,wq:1.5,cH:160,Qnp:60,cBnp:10,Bm:0.3,kE0:0.03,bP:2,pKg:4.5,
 Gmax:58,KsG:2,kP:0.4,kV:0.2,kGRP:0.05,tG:7,
 kHis:2.4,KhG:60,tHis:3,tSst:3,pHs:3,tFus:10,tCeph:25,
 Vd:0.1,Bd:0.8,pKd:6.1,Ad0:0.2,tD:10,Bduo:1,fBile:0.2,
 Sb:1,kS:9,pHsec:4.5,tSec:4,Cb:1,kF:5,kPp:3,tCck:4,
 Bmax:30,Ky:14,y0:0.483,kCp:0.25,kAp:0.2,tB:8,Kz:0.9,tEnz:8,kc:0.2,kd:1.5}),
derived(s,p){
 const V=Math.max(0.01,s.Vg/1000);
 // стомах: pH от титруемата киселина и белтъчния буфер
 const Bt=p.bP*Math.max(0,s.Pg)+p.Bm,pH=phBuf(s.Ag,Bt,p.pKg,V,0.8,7),Hfree=1000*Math.pow(10,-pH);
 const dist=pos(s.Vg-50)/(pos(s.Vg-50)+300);
 const achM=Math.max(0,s.ach)*(1-p.atr/100);                       // мускаринов ефект (M₃, M на D клетката)
 // D клетка (антрум): pH < 3 → соматостатин; секретин и CCK я стимулират; вагусът (M) я потиска
 const aS=sg(pH,p.pHs,0.35);
 const sstT=p.dsst/100*(0.1+0.9*aS)*(1+0.08*pos(s.sec/p.Sb-1)+0.03*pos(s.cck/p.Cb-1))/(1+0.1*pos(achM-1));
 // G клетка: пептиди, разтягане, вагус (GRP — не се блокира от атропин); спирачка — соматостатин; + тумор
 const pep=s.Pg/(s.Pg+10),gdr=1+p.kP*pep+p.kV*dist+p.kGRP*pos(s.ach-1);
 const gasT=p.Gmax*p.gcm/100*gdr/(1+p.KsG*s.sst*s.sst)+p.gtum;
 // ECL клетка: гастрин (CCK₂) + ACh → хистамин; соматостатин потиска
 const eG=s.gas/(s.gas+p.KhG);
 const hisT=(0.2+p.kHis*eG+0.2*achM)/(1+0.3*(s.sst-1));
 // париетална клетка: cAMP (H₂) × Ca²⁺ (M₃, CCK₂) — потенциране
 const c=Math.max(0,s.his)*(1-p.h2b/100),q=0.5*achM+0.5*eG/0.25,x=c*(1+q)+p.wq*q,act=x*x/(x*x+p.Kx*p.Kx);
 const pumps=s.fus*(1-p.ppi/100),HCl=p.MAO*p.pm/100*pumps;          // mmol/h
 // изпразване: CCK и киселина в дуоденума го забавят (ентерогастрален рефлекс, ентерогастрони)
 const phd=phBuf(s.Ad+p.Ad0,p.Bd,p.pKd,p.Vd,1,8),aD=sg(phd,p.pHsec,0.35);
 const brake=1/(1+p.kc*pos(s.cck/p.Cb-1)+p.kd*aD),kE=p.kE0*brake;
 const Jacid=60*kE*s.Ag,Jfat=60*kE*s.Fg,Jprot=60*kE*s.Pg;          // mmol/h, g/h
 // хормони на дуоденума
 const secT=p.Sb*(1+p.kS*aD),cckT=p.Cb*(1+p.kF*Jfat/(Jfat+3)+p.kPp*Jprot/(Jprot+3));
 // панкреас: дуктус (секретин → cAMP → CFTR), потенциран от CCK и ACh; ацинус (CCK, ACh → ензими)
 const y=p.y0*(s.sec/p.Sb)*(1+p.kCp*pos(s.cck/p.Cb-1))*(1+p.kAp*pos(achM-1)),HCO3T=p.Bmax*y/(y+p.Ky);
 const z=0.1+0.5*pos(s.cck/p.Cb-1)+0.5*pos(achM-1),enzT=100*z/(z+p.Kz);
 const r=s.HCO3p/p.Bmax,cHCO3=Math.min(145,25+138*r/(r+0.15)),Qpj=1000*s.HCO3p/cHCO3;
 const Qg=p.Qnp+1000*HCl/p.cH;                                      // mL/h
 return {pH,Hfree,HCl,tide:HCl,act,pumps,Qg,GE:kE*s.Vg,brake,aS,dist,achM,gpg:s.gas*2.1,
  pHd:phd,aD,Jacid,Jfat,Qpj,cHCO3,cCl:Math.max(0,155-cHCO3),
  sstT,gasT,hisT,secT,cckT,HCO3T,enzT,kE}},
step(s,p,dt){const d=M.derived(s,p),r=t=>1-Math.exp(-dt/t);
 const achT=p.vgs/100*(1+3*s.ceph+1.5*d.dist);
 const JB=(s.HCO3p*(1+p.fBile)+p.Bduo*p.dB/100)/60;                 // mmol/min към дуоденума
 return {
  Vg:Math.max(5,s.Vg+(d.Qg/60-d.kE*s.Vg)*dt),
  Ag:s.Ag+((d.HCl-p.Qnp*p.cBnp/1000)/60-d.kE*s.Ag)*dt,
  Pg:Math.max(0,s.Pg-d.kE*s.Pg*dt),Fg:Math.max(0,s.Fg-d.kE*s.Fg*dt),
  ceph:s.ceph*(1-r(p.tCeph)),ach:s.ach+(achT-s.ach)*r(1),
  sst:s.sst+(d.sstT-s.sst)*r(p.tSst),gas:s.gas+(d.gasT-s.gas)*r(p.tG),his:s.his+(d.hisT-s.his)*r(p.tHis),
  fus:s.fus+(d.act-s.fus)*r(p.tFus),
  Ad:s.Ad+(d.Jacid/60-JB-s.Ad/p.tD)*dt,
  sec:s.sec+(d.secT-s.sec)*r(p.tSec),cck:s.cck+(d.cckT-s.cck)*r(p.tCck),
  HCO3p:s.HCO3p+(d.HCO3T-s.HCO3p)*r(p.tB),enz:s.enz+(d.enzT-s.enz)*r(p.tEnz)}},
init(p){let s={Vg:50,Ag:0.7,Pg:0,Fg:0,ceph:0,ach:p.vgs/100,sst:1,gas:20,his:1,fus:0.07,Ad:0,sec:1,cck:1,HCO3p:1,enz:10};
 for(let i=0;i<3000;i++)s=M.step(s,p,0.2);                          // 600 min на гладно
 if(p.m0){s.Vg+=p.mealV;s.Pg+=p.mealP;s.Fg+=p.mealF;s.ceph=1}
 if(p.c0)s.ceph=1;
 return s}};

  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), L = (bg, en) => { if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const EN = (window.__EN = window.__EN || {});
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { H: "#e03131", hco: "#1c7ed6", cl: "#4dabf7", ach: "#9c36b5", gas: "#e8590c", his: "#ff8a65", sst: "#868e96", cck: "#7950f2" };

  // ---------- СЪСТОЯНИЕ ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  let START = {}, EXTRA = {};            // START — еднократни начални условия (m0, c0); EXTRA — постоянни непоказвани параметри на пресета (gcm)
  const mkPre = (n, set, info, st, ex) => { const o = { n, info }; Object.defineProperty(o, "set", { enumerable: true, get() { START = st || {}; EXTRA = ex || {}; return set; } }); return o; };
  const PRE = {
    fast: mkPre(L("Здрав човек на гладно", "Healthy person, fasting"), {}, L("pH ≈1,9, HCl ≈2 mmol/h, гастрин ≈20 pmol/L. Ниското pH държи соматостатина включен.", "pH ≈1.9, HCl ≈2 mmol/h, gastrin ≈20 pmol/L. The low pH keeps somatostatin on.")),
    meal: mkPre(L("Хранене (стомашна фаза)", "Meal (gastric phase)"), {}, L("500 mL храна. На 30 min: pH ≈5,3, гастрин ≈83 pmol/L, HCl ≈16 mmol/h, CCK ≈7,6 pmol/L. След ≈2 h pH < 3 и гастринът пада.", "500 mL of food. At 30 min: pH ≈5.3, gastrin ≈83 pmol/L, HCl ≈16 mmol/h, CCK ≈7.6 pmol/L. After ≈2 h pH < 3 and gastrin falls."), { m0: 1 }),
    zes: mkPre(L("Синдром на Zollinger–Ellison", "Zollinger–Ellison syndrome"), { gtum: 500, pm: 200 }, L("Гастрин ≈510 pmol/L (≈1070 pg/mL), двойна париетална маса. HCl ≈28 mmol/h, pH ≈0,9, в дуоденума ≈1,7.", "Gastrin ≈510 pmol/L (≈1070 pg/mL), doubled parietal mass. HCl ≈28 mmol/h, pH ≈0.9, duodenum ≈1.7.")),
    atroph: mkPre(L("Атрофичен гастрит", "Atrophic gastritis"), { pm: 3 }, L("Остават 3 % от париеталните клетки, G клетките хиперплазират. pH ≈7, HCl < 0,5 mmol/h, гастрин ≈230 pmol/L — отговор на липсата на киселина.", "3 % of parietal cells remain; G cells are hyperplastic. pH ≈7, HCl < 0.5 mmol/h, gastrin ≈230 pmol/L — a response to the missing acid."), null, { gcm: 400 }),
    ppi: mkPre(L("Лечение с ИПП", "PPI therapy"), { ppi: 90 }, L("Омепразол блокира 90 % от помпите. pH на гладно ≈4,9, HCl ≈0,8 mmol/h; спирачката отпада и гастринът расте ≈2,8× (≈57 pmol/L).", "Omeprazole blocks 90 % of the pumps. Fasting pH ≈4.9, HCl ≈0.8 mmol/h; the brake is released and gastrin rises ≈2.8× (≈57 pmol/L)."))
  };
  const KEYS = ["ppi", "h2b", "atr", "gtum", "pm"];
  const full = p => { const o = Object.assign(M.params0(), EXTRA); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };
  const EV = {
    meal: { l: L("Хранене", "Meal"), f: (s, p) => { const q = full(p || {}); s.Vg += q.mealV; s.Pg += q.mealP; s.Fg += q.mealF; s.ceph = 1; } },   // p от mkSim носи само плъзгачите
    think: { l: L("Мисъл за храна", "Thinking of food"), f: s => { s.ceph = 1; } }
  };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "ppi", label: L("Инхибитор на протонната помпа", "Proton-pump inhibitor"), min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("дял блокирани помпи", "share of blocked pumps") },
    { k: "h2b", label: L("H₂-блокер", "H₂ blocker"), min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("дял блокирани H₂ рецептори", "share of blocked H₂ receptors") },
    { k: "atr", label: L("Атропин (M-блок)", "Atropine (M block)"), min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("M₃ и M на D; GRP остава", "M₃ and M on D; GRP stays") },
    { k: "gtum", label: L("Гастрин от тумор", "Tumour gastrin"), min: 0, max: 1000, step: 50, value: 0, unit: "pmol/L", hint: L("ZES > 10× норма", "ZES > 10× normal") },
    { k: "pm", label: L("Париетална маса", "Parietal cell mass"), min: 0, max: 300, step: 5, value: 100, unit: "%", hint: L("атрофия ↓, ZES ↑", "atrophy ↓, ZES ↑") }
  ];
  const TX = {
    stom: L("Стомах", "Stomach"), duo: L("Дуоденум", "Duodenum"), vag: L("Вагус · ACh", "Vagus · ACh"), sst: L("D · соматостатин", "D · somatostatin"),
    g: L("G · гастрин", "G · gastrin"), ecl: L("ECL · хистамин", "ECL · histamine"), par: L("Париетална · HCl", "Parietal · HCl"),
    ceph: L("Цефална", "Cephalic"), gast: L("Стомашна", "Gastric"), int: L("Чревна", "Intestinal"),
    sec: L("S · секретин", "S · secretin"), cck: L("I · CCK", "I · CCK"), panc: L("Панкреас", "Pancreas"), enz: L("ензими", "enzymes"), hco: L("HCO₃⁻ сок", "HCO₃⁻ juice"),
    brake: L("дуоденална спирачка", "duodenal brake"), min: L("време, min", "time, min"), ph: L("pH в стомаха", "gastric pH"), hcl: L("HCl, mmol/h", "HCl, mmol/h"),
    hor: L("хормони, × гладно", "hormones, × fasting"), flow: L("дебелина на стрелката ∝ сигнала", "arrow width ∝ signal"), vol: L("обем", "volume")
  };
  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif";
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 330);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const arrow = (x1, y1, x2, y2, w, col, dash) => { w = Math.max(0.6, Math.min(9, w)); const a = Math.atan2(y2 - y1, x2 - x1), hl = 5 + w * 1.3;
      g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = w; g.globalAlpha = .9; g.setLineDash(dash || []);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2 - Math.cos(a) * hl * .6, y2 - Math.sin(a) * hl * .6); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - hl * Math.cos(a - .45), y2 - hl * Math.sin(a - .45)); g.lineTo(x2 - hl * Math.cos(a + .45), y2 - hl * Math.sin(a + .45)); g.closePath(); g.fill(); g.restore(); };
    const node = (x, y, w, h, name, sub, col, lvl) => { g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(x, y, w, h);
      g.fillStyle = col; g.globalAlpha = .25 + .5 * Math.min(1, lvl); g.fillRect(x, y + h - 4, w * Math.min(1, lvl), 4); g.globalAlpha = 1;
      g.strokeStyle = col; g.lineWidth = 1.5; g.strokeRect(x, y, w, h);
      txt(T_(name), x + 6, y + 15, 11, "rgba(255,255,255,.95)", 600); txt(sub, x + 6, y + h - 10, 11.5, col, 700); };
    // ---------- стомах (вляво) ----------
    const path = () => { g.beginPath(); g.moveTo(66, 44); g.bezierCurveTo(90, 38, 108, 52, 120, 76); g.bezierCurveTo(140, 100, 190, 112, 196, 170); g.bezierCurveTo(200, 232, 150, 268, 100, 262); g.bezierCurveTo(52, 256, 34, 214, 46, 170); g.bezierCurveTo(54, 140, 60, 110, 56, 80); g.bezierCurveTo(54, 62, 58, 50, 66, 44); g.closePath(); };
    path(); g.fillStyle = "rgba(255,255,255,.05)"; g.fill();
    g.save(); path(); g.clip(); const lv = Math.min(1, s.Vg / 900), top = 264 - lv * 200;
    g.globalAlpha = .45; g.fillStyle = d.pH < 3 ? C.H : d.pH < 5 ? C.his : C.hco; g.fillRect(30, top, 180, 270 - top); g.globalAlpha = 1;
    g.fillStyle = "rgba(255,255,255,.4)"; for (let i = 0; i < Math.min(30, d.HCl * 2 + 3); i++) { g.beginPath(); g.arc(60 + ((i * 47 + t * .6 * (1 + i % 3)) % 120), 262 - ((i * 31 + t * 1.2) % Math.max(30, 262 - top)), 1.7, 0, 7); g.fill(); }
    g.restore(); path(); g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 2; g.stroke();
    txt(T_(TX.stom), 100, 22, 13, "#fff", 700, "center");
    txt(T_(TX.vol) + " " + f(s.Vg, 0) + " mL", 128, 212, 11.5, "#fff", 600, "center");
    txt("HCl " + f(d.HCl, 1) + " mmol/h", 128, 228, 12, "#fff", 700, "center");
    // pH скала 1–7
    const py = v => 266 - (Math.min(7, Math.max(1, v)) - 1) / 6 * 220, X0 = 12;
    [[1, 3, C.H, .55], [3, 5, C.his, .4], [5, 7, C.hco, .45]].forEach(b => { g.globalAlpha = b[3]; g.fillStyle = b[2]; g.fillRect(X0, py(b[1]), 12, py(b[0]) - py(b[1])); });
    g.globalAlpha = 1; for (let v = 1; v <= 7; v += 2) { txt(String(v), X0 + 15, py(v) + 4, 10.5, "rgba(255,255,255,.75)"); }
    txt("pH", X0, 34, 11, "rgba(255,255,255,.6)");
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(X0 + 12, py(d.pH)); g.lineTo(X0 + 20, py(d.pH) - 5); g.lineTo(X0 + 20, py(d.pH) + 5); g.closePath(); g.fill();
    g.fillStyle = "rgba(22,22,26,.92)"; g.fillRect(X0 + 20, py(d.pH) - 20, 27, 17);   // подложка: числото не се слива с контура на стомаха
    txt(f(d.pH, 1), X0 + 22, py(d.pH) - 7, 12, "#fff", 700);
    // три фази
    const ph = [[TX.ceph, s.ceph > .15 || s.ach > 1.4], [TX.gast, d.dist > .08 || s.Pg > 1], [TX.int, d.aD > .3 || d.Jfat > .5 || s.cck > 2]];
    ph.forEach((x, i) => { const bx = 8 + i * 66; g.fillStyle = x[1] ? C.ach : "rgba(255,255,255,.06)"; g.globalAlpha = x[1] ? .55 : 1; g.fillRect(bx, 288, 62, 22); g.globalAlpha = 1; g.strokeStyle = x[1] ? C.ach : "rgba(255,255,255,.25)"; g.lineWidth = 1; g.strokeRect(bx, 288, 62, 22);
      txt(T_(x[0]), bx + 31, 303, 10.5, x[1] ? "#fff" : "rgba(255,255,255,.55)", 600, "center"); });
    // ---------- верига (център) ----------
    const eG = s.gas / (s.gas + 60), W = v => 0.8 + v * 1.6;
    const bx = 226, bw = 112;
    node(bx - 4, 26, 98, 40, TX.vag, f(d.achM, 1) + " ×", C.ach, d.achM / 4);
    node(bx + 112, 26, 108, 40, TX.sst, f(s.sst, 2) + " ×", C.sst, s.sst / 1.5);
    node(bx + 48, 100, bw, 42, TX.g, f(s.gas, 0) + " pmol/L", C.gas, s.gas / 200);
    node(bx + 48, 170, bw, 42, TX.ecl, f(s.his, 2) + " ×", C.his, s.his / 3);
    node(bx + 48, 240, bw, 42, TX.par, f(d.HCl, 1) + " mmol/h", C.H, d.HCl / 30);
    arrow(bx + 104, 142, bx + 104, 170, W(eG * 3), C.gas);                               // гастрин → ECL
    arrow(bx + 104, 212, bx + 104, 240, W(Math.min(3, s.his) * .9), C.his);              // хистамин → париетална
    arrow(bx + 162, 142, bx + 188, 142, 0, "transparent");
    g.save(); g.strokeStyle = C.gas; g.lineWidth = W(eG * 2); g.globalAlpha = .9; g.beginPath(); g.moveTo(bx + 160, 130); g.lineTo(bx + 190, 130); g.lineTo(bx + 190, 255); g.lineTo(bx + 166, 255); g.stroke(); g.restore();
    arrow(bx + 170, 255, bx + 160, 255, W(eG * 2), C.gas);                               // гастрин → париетална (CCK₂)
    arrow(bx + 20, 66, bx + 70, 100, W(Math.max(0, s.ach - .5)), C.ach);                 // ACh/GRP → G
    arrow(bx + 14, 66, bx + 54, 170, W(d.achM * .6), C.ach);                             // ACh → ECL
    arrow(bx + 8, 66, bx + 48, 258, W(d.achM * .7), C.ach, [5, 3]);                      // ACh → париетална (M₃)
    arrow(bx + 150, 66, bx + 124, 100, W(s.sst * 1.2), C.sst, [4, 3]);                   // SST ⊣ G
    arrow(bx + 172, 66, bx + 150, 170, W(s.sst * .8), C.sst, [4, 3]);                    // SST ⊣ ECL
    arrow(bx + 48, 258, 188, 230, W(d.pumps * 8), C.H);                                  // HCl → стомах
    txt("H₂", bx + 114, 232, 10.5, C.his, 700); txt("M₃", bx + 34, 236, 10.5, C.ach, 700);
    if (P.ppi > 0) txt("PPI " + f(P.ppi, 0) + " %", bx + 104, 296, 11, C.H, 700, "center");
    // ---------- дуоденум (вдясно) ----------
    const RX = 470, RW = 160;
    g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(RX, 26, RW, 70); g.strokeStyle = d.pHd < 4.5 ? C.H : "rgba(255,255,255,.4)"; g.lineWidth = 1.5; g.strokeRect(RX, 26, RW, 70);
    txt(T_(TX.duo), RX + 8, 44, 12.5, "#fff", 700); txt("pH " + f(d.pHd, 1), RX + RW - 8, 44, 12.5, d.pHd < 4.5 ? C.H : C.hco, 700, "right");
    txt(f(d.Jacid, 1) + " mmol/h H⁺ · " + f(d.Jfat, 1) + " g/h", RX + 8, 62, 10.5, "rgba(255,255,255,.7)");
    node(RX, 108, 76, 40, TX.sec, f(s.sec, 1) + " pM", C.hco, s.sec / 8);
    node(RX + 84, 108, 76, 40, TX.cck, f(s.cck, 1) + " pM", C.cck, s.cck / 8);
    arrow(RX + 38, 96, RX + 38, 108, W(d.aD * 2), C.H); arrow(RX + 122, 96, RX + 122, 108, W(d.Jfat / 4 + .3), C.cck);
    g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(RX, 190, RW, 100); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1; g.strokeRect(RX, 190, RW, 100);
    txt(T_(TX.panc), RX + 8, 208, 12.5, "#fff", 700);
    const bar = (x, y, w, v, vmax, col) => { g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x, y, w, 10); g.fillStyle = col; g.fillRect(x, y, Math.max(1, Math.min(1, v / vmax) * w), 10); };
    txt(T_(TX.hco) + " " + f(s.HCO3p, 1) + " mmol/h", RX + 8, 230, 11, C.hco, 700); bar(RX + 8, 235, RW - 16, s.HCO3p, 30, C.hco);
    txt("HCO₃⁻ " + f(d.cHCO3, 0) + " · Cl⁻ " + f(d.cCl, 0) + " mmol/L", RX + 8, 262, 10.5, C.cl, 600);
    txt(T_(TX.enz) + " " + f(s.enz, 0) + " %", RX + 8, 280, 11, C.cck, 700); bar(RX + 80, 271, RW - 88, s.enz, 100, C.cck);
    arrow(RX + 38, 148, RX + 38, 190, W(Math.min(3, d.HCO3T / 10)), C.hco); arrow(RX + 122, 148, RX + 122, 190, W(Math.min(3, (s.cck - .5) / 2)), C.cck);
    // дуоденална спирачка (към стомаха)
    const bw2 = (1 - d.brake) * 8;
    g.save(); g.strokeStyle = C.cck; g.lineWidth = Math.max(.8, bw2); g.setLineDash([6, 4]); g.globalAlpha = .85; g.beginPath(); g.moveTo(RX - 2, 62); g.lineTo(RX - 28, 62); g.lineTo(RX - 28, 320); g.lineTo(100, 320); g.lineTo(100, 270); g.stroke(); g.restore();
    arrow(100, 280, 100, 266, Math.max(.8, bw2), C.cck);
    txt(T_(TX.brake) + " " + f((1 - d.brake) * 100, 0) + " %", 300, 316, 10.5, C.cck, 600, "center");
  }
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    return [[L("pH в стомаха", "Gastric pH"), f(d.pH, 1)], [L("HCl", "HCl"), f(d.HCl, 1) + " mmol/h"], [L("Гастрин", "Gastrin"), f(s.gas, 0) + " pmol/L"],
      [L("Хистамин", "Histamine"), f(s.his, 2) + " ×"], [L("Секретин", "Secretin"), f(s.sec, 1) + " pmol/L"], [L("CCK", "CCK"), f(s.cck, 1) + " pmol/L"],
      [L("pH в дуоденума", "Duodenal pH"), f(d.pHd, 1)], [L("HCO₃⁻ от панкреаса", "Pancreatic HCO₃⁻"), f(s.HCO3p, 1) + " mmol/h"],
      [L("Ензими", "Enzymes"), f(s.enz, 0) + " %"], [L("Обем в стомаха", "Gastric volume"), f(s.Vg, 0) + " mL"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    if (P.ppi >= 50) return T_(L("Протонната помпа е блокирана: киселината пада, спирачката отпада и гастринът расте.", "The proton pump is blocked: acid falls, the brake is released and gastrin rises."));
    if (P.gtum >= 200 || (s.gas > 200 && d.pH < 3)) return T_(L("Гастрин от тумор не се подчинява на обратната връзка: киселината е висока при висок гастрин (Zollinger–Ellison).", "Tumour gastrin escapes feedback: acid is high while gastrin is high (Zollinger–Ellison)."));
    if (P.pm < 20) return T_(L("Липсват париетални клетки: pH е висок, а гастринът расте заради липсата на спирачка.", "Parietal cells are lost: pH is high and gastrin rises because the brake is missing."));
    if (d.brake < .6) return T_(L("Киселина и CCK в дуоденума забавят изпразването на стомаха (дуоденална спирачка).", "Acid and CCK in the duodenum slow gastric emptying (duodenal brake)."));
    if (d.aD > .5) return T_(L("Киселият химус в дуоденума (pH < 4,5) освобождава секретин: панкреасът отделя HCO₃⁻ сок.", "Acid chyme in the duodenum (pH < 4.5) releases secretin: the pancreas secretes HCO₃⁻ juice."));
    if (s.cck > 3) return T_(L("Мазнини и пептиди освобождават CCK: ензими от ацинусите и по-бавно изпразване.", "Fat and peptides release CCK: acinar enzymes and slower emptying."));
    if (s.ceph > .3) return T_(L("Цефална фаза: вагусът отделя ACh и GRP още преди храната да стигне до стомаха.", "Cephalic phase: the vagus releases ACh and GRP before food reaches the stomach."));
    if (d.pH > 4) return T_(L("Храната буферира киселината: pH расте, соматостатинът спира и гастринът се освобождава.", "Food buffers the acid: pH rises, somatostatin stops and gastrin is released."));
    return T_(L("Гладно: ниското pH държи соматостатина включен и гастринът остава нисък.", "Fasting: the low pH keeps somatostatin on and gastrin stays low."));
  }
  const INK = () => (typeof css === "function" ? css("--ink") : "#1d1d1f");   // pH е с цвета на текста: червеното остава за HCl
  const win = h => { const T = Math.max(60, Math.ceil((h.length ? h[h.length - 1][0] : 0) / 30) * 30); return [Math.max(0, T - 240), T]; };
  const plots = [
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0, ymax: 8, xlabel: T_(TX.min), ylabel: T_(TX.ph), y2: { min: 0, max: Math.max(40, Math.ceil(Math.max(0, ...h.map(a => a[2])) / 20) * 20), label: T_(TX.hcl), color: C.H },
        series: [{ x, y: h.map(a => a[1]), color: INK(), width: 2.4 }, { x, y: h.map(a => a[2]), color: C.H, width: 2.2, dash: [5, 3], ax: 2 }], hlines: [{ y: 3, color: C.sst, label: "3" }] }; } },
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0, ymax: Math.max(6, Math.ceil(Math.max(4, ...h.map(a => a[3] / 20), ...h.map(a => a[4]), ...h.map(a => a[5])) / 2) * 2), xlabel: T_(TX.min), ylabel: T_(TX.hor),
        series: [{ x, y: h.map(a => a[3] / 20), color: C.gas, width: 2.4 }, { x, y: h.map(a => a[4]), color: C.hco, width: 2 }, { x, y: h.map(a => a[5]), color: C.cck, width: 2, dash: [5, 3] }] }; } }
  ];
  /*GEN:BEGIN*/
const tests=[
 {q:L("Кой белтък изнася H⁺ в лумена на стомаха?","Which protein exports H⁺ into the gastric lumen?"),
  opts:[L("H⁺/K⁺-ATP-азата","The H⁺/K⁺-ATPase"),L("V-тип H⁺-ATP-аза","V-type H⁺-ATPase"),"NHE (Na⁺/H⁺)","AE2 (Cl⁻/HCO₃⁻)"],a:0,lvl:"R",stg:4,
  why:[L("Вярно: тя изнася H⁺ срещу K⁺ за всеки ATP.","Correct: it exports H⁺ for K⁺ per ATP."),
   L("V-тип помпата подкислява лизозомите.","The V-type pump acidifies lysosomes."),
   L("NHE изнася H⁺ към кръвта, не към лумена.","NHE exports H⁺ to the blood, not the lumen."),
   L("AE2 пренася HCO₃⁻ и Cl⁻, не H⁺.","AE2 carries HCO₃⁻ and Cl⁻, not H⁺.")],
  expl:L("G&H гл. 65.","G&H ch. 65.")},
 {q:L("Кой е главният стимул за секретина?","What is the main stimulus for secretin?"),
  opts:[L("Разтягане на стомаха","Gastric distension"),L("Киселина в дуоденума","Acid in the duodenum"),L("Гастрин","Gastrin"),L("Мазнини","Fat")],a:1,lvl:"R",stg:5,
  why:[L("Разтягането стимулира вагуса и G клетките.","Distension stimulates the vagus and G cells."),
   L("Вярно: S клетките реагират на pH < 4,5.","Correct: S cells respond to pH < 4.5."),
   L("Гастринът не освобождава секретин.","Gastrin does not release secretin."),
   L("Мазнините освобождават главно CCK.","Fat mainly releases CCK.")],
  expl:L("Максимум при pH ≈3.","Maximal at pH ≈3.")},
 {q:L("Защо час след богата на белтък храна pH е ≈5, макар HCl да расте 8 пъти?","Why is pH ≈5 an hour after a protein meal, although HCl rises 8-fold?"),
  opts:[L("Панкреасен HCO₃⁻ се връща","Pancreatic HCO₃⁻ flows back"),L("Клетките не работят","The cells are idle"),L("Соматостатинът спира помпата","Somatostatin stops the pump"),L("Белтъците буферират H⁺","Proteins buffer H⁺")],a:3,lvl:"U",stg:2,
  why:[L("Пилорът не връща панкреасен сок.","The pylorus does not return pancreatic juice."),
   L("HCl вече е ≈16 mmol/h, значи клетките работят.","HCl is already ≈16 mmol/h, so the cells work."),
   L("При pH > 3 соматостатинът е изключен.","At pH > 3 somatostatin is off."),
   L("Вярно: пептидите свързват H⁺.","Correct: peptides bind H⁺.")],
  expl:L("Високото pH маха спирачката и гастринът расте ×4.","The high pH lifts the brake and gastrin rises ×4.")},
 {q:L("Какво връща гастрина към нормата ≈2 h след хранене?","What returns gastrin to normal ≈2 h after a meal?"),
  opts:[L("pH < 3 → соматостатин","pH < 3 → somatostatin"),L("Изтощени G клетки","Exhausted G cells"),L("Вагусът","The vagus"),"CCK"],a:0,lvl:"U",stg:7,
  why:[L("Вярно: D клетките отделят соматостатин при pH < 3.","Correct: D cells release somatostatin at pH < 3."),
   L("При ахлорхидрия G клетките работят с години.","In achlorhydria G cells work for years."),
   L("Вагусът стимулира G клетките чрез GRP.","The vagus stimulates G cells via GRP."),
   L("CCK бави стомаха, но не спира гастрина.","CCK slows the stomach but does not stop gastrin.")],
  expl:L("Отрицателна обратна връзка.","Negative feedback.")},
 {q:L("Какво е „алкален прилив“?","What is the 'alkaline tide'?"),
  opts:[L("HCO₃⁻ от париеталните клетки в кръвта","Parietal-cell HCO₃⁻ to blood"),L("Хипервентилация","Hyperventilation"),L("HCO₃⁻ в слузта","HCO₃⁻ in mucus"),L("HCO₃⁻ от панкреаса в кръвта","Pancreatic HCO₃⁻ to blood")],a:0,lvl:"U",stg:4,
  why:[L("Вярно: по един HCO₃⁻ за всеки H⁺, през AE2.","Correct: one HCO₃⁻ per H⁺, via AE2."),
   L("Дишането не се променя.","Breathing does not change."),
   L("Слузният HCO₃⁻ остава в лумена.","Mucus HCO₃⁻ stays in the lumen."),
   L("Панкреасният HCO₃⁻ отива в дуоденума.","Pancreatic HCO₃⁻ goes to the duodenum.")],
  expl:L("Урината след хранене е по-алкална.","Urine is more alkaline after a meal.")},
 {q:L("H₂-блокер 70 % сваля HCl след хранене от ≈16 на ≈7 mmol/h, макар ACh и гастринът да не са блокирани. Защо?","An H₂ blocker (70 %) cuts meal HCl from ≈16 to ≈7 mmol/h, although ACh and gastrin are not blocked. Why?"),
  opts:[L("Блокира и CCK₂","It also blocks CCK₂"),L("H₂ е на G клетките","H₂ is on G cells"),L("Блокира помпата","It blocks the pump"),L("Хистаминът потенцира ACh и гастрина","Histamine potentiates ACh and gastrin")],a:3,lvl:"U",stg:3,
  why:[L("H₂-блокерите не засягат CCK₂.","H₂ blockers spare CCK₂."),
   L("H₂ рецепторът е на париеталната клетка.","The H₂ receptor is on the parietal cell."),
   L("Помпата се блокира от ИПП.","The pump is blocked by PPIs."),
   L("Вярно: без cAMP сигналите на Ca²⁺ отслабват.","Correct: without cAMP the Ca²⁺ signals weaken.")],
  expl:L("ИПП 90 %: върх ≈1,7 mmol/h.","PPI 90 %: peak ≈1.7 mmol/h.")},
 {q:L("Как се мени панкреасният сок при силна стимулация със секретин?","How does pancreatic juice change under strong secretin stimulation?"),
  opts:[L("Na⁺ ↑ до 300","Na⁺ ↑ to 300"),L("HCO₃⁻ ↑ до 145, Cl⁻ ↓","HCO₃⁻ ↑ to 145, Cl⁻ ↓"),L("Само обемът расте","Only volume rises"),"HCO₃⁻ ↓, Cl⁻ ↑"],a:1,lvl:"U",stg:6,
  why:[L("Сокът е изотоничен, Na⁺ е като в плазмата.","The juice is isotonic; Na⁺ is as in plasma."),
   L("Вярно: HCO₃⁻ замества Cl⁻, сборът е ≈150 mmol/L.","Correct: HCO₃⁻ replaces Cl⁻, the sum stays ≈150 mmol/L."),
   L("Съставът се мени с потока.","Composition changes with flow."),
   L("Така е при слаб поток.","That is the case at low flow.")],
  expl:L("G&H гл. 65.","G&H ch. 65.")},
 {q:L("Пациент на омепразол от 6 месеца има гастрин ≈57 pmol/L (норма ≈20). Защо?","A patient on omeprazole for 6 months has gastrin ≈57 pmol/L (normal ≈20). Why?"),
  opts:[L("Бъбречна недостатъчност","Renal failure"),L("ИПП стимулира G клетките","The PPI stimulates G cells"),L("При pH > 3 спирачката отпада","At pH > 3 the brake is released"),L("Гастрином","Gastrinoma")],a:2,lvl:"A",stg:7,
  why:[L("Нищо тук не подсказва бъбречна болест.","Nothing here suggests renal disease."),
   L("ИПП действа само върху помпата.","The PPI acts only on the pump."),
   L("Вярно: D клетките замлъкват и G клетките работят свободно.","Correct: D cells fall silent and G cells run free."),
   L("Гастриномът дава > 10× норма при pH < 2.","Gastrinoma gives > 10× normal at pH < 2.")],
  expl:L("Преди изследване за гастрином ИПП се спира.","PPIs are stopped before testing for gastrinoma.")},
 {q:L("Мъж с язви в дуоденума и йеюнума и стеаторея; гастрин ≈510 pmol/L, pH 0,9. Откъде е стеатореята?","A man with duodenal and jejunal ulcers and steatorrhoea; gastrin ≈510 pmol/L, pH 0.9. Why the steatorrhoea?"),
  opts:[L("Няма CCK","No CCK"),L("pH ≈1,7 в дуоденума спира липазата","Duodenal pH ≈1.7 stops lipase"),L("Атрофия на панкреаса","Pancreatic atrophy"),L("Гастринът ускорява перисталтиката","Gastrin speeds peristalsis")],a:1,lvl:"A",stg:5,
  why:[L("CCK се отделя нормално.","CCK is released normally."),
   L("Вярно: HCl ≈28 mmol/h надвишава HCO₃⁻ (≈8,5 mmol/h).","Correct: HCl ≈28 mmol/h exceeds HCO₃⁻ (≈8.5 mmol/h)."),
   L("Панкреасът работи на максимум.","The pancreas works at maximum."),
   L("Диарията е главно от обема киселина.","The diarrhoea is mainly from the acid volume.")],
  expl:"Zollinger–Ellison."},
 {q:L("Жена с пернициозна анемия има гастрин ≈230 pmol/L. Кое я отличава от гастрином?","A woman with pernicious anaemia has gastrin ≈230 pmol/L. What distinguishes her from gastrinoma?"),
  opts:[L("Нисък гастрин","Low gastrin"),L("Максимален секретин","Maximal secretin"),L("pH ≈7 — няма киселина","pH ≈7 — no acid"),"pH < 2"],a:2,lvl:"A",stg:3,
  why:[L("Гастринът е висок и при двете.","Gastrin is high in both."),
   L("Секретинът е максимален при гастрином.","Secretin is maximal in gastrinoma."),
   L("Вярно: париеталните клетки липсват, спирачката я няма.","Correct: parietal cells are lost, so the brake is gone."),
   L("pH < 2 е картината при гастрином.","pH < 2 is the gastrinoma picture.")],
  expl:L("Липсва и вътрешният фактор → B₁₂ ↓.","Intrinsic factor is also lost → B₁₂ ↓.")},
 {q:L("Как се мени киселината след трункална ваготомия?","How does acid change after truncal vagotomy?"),
  opts:[L("Базалната ↓ ≈40 %, след хранене ↓ ≈70 %","Basal ↓ ≈40 %, meal ↓ ≈70 %"),L("Расте","It rises"),L("Изчезва","It disappears"),L("Не се мени","No change")],a:0,lvl:"A",stg:1,
  why:[L("Вярно: отпада ACh; гастринът леко се качва.","Correct: ACh is lost; gastrin rises slightly."),
   L("Ваготомията маха стимули.","Vagotomy removes stimuli."),
   L("Гастринът и хистаминът остават.","Gastrin and histamine remain."),
   L("Вагусът е главен стимул.","The vagus is a major stimulus.")],
  expl:L("Модел: 16 → 4,8 mmol/h на 30 min.","Model: 16 → 4.8 mmol/h at 30 min.")},
 {q:L("H. pylori в антрума и язва на булбуса; HCl на гладно ≈6 mmol/h. Защо се уврежда дуоденумът?","Antral H. pylori and a bulb ulcer; fasting HCl ≈6 mmol/h. Why is the duodenum damaged?"),
  opts:[L("Няма ензими","No enzymes"),L("CCK е блокиран","CCK is blocked"),L("Соматостатин ↓, киселина ↑, HCO₃⁻ ↓","Somatostatin ↓, acid ↑, HCO₃⁻ ↓"),L("Киселината е ниска","Acid is low")],a:2,lvl:"A",stg:5,
  why:[L("Ензимите не причиняват язва.","Enzymes do not cause ulcers."),
   L("H. pylori не засяга CCK.","H. pylori does not affect CCK."),
   L("Вярно: pH в булбуса пада до ≈4,7 след хранене.","Correct: bulb pH falls to ≈4.7 after a meal."),
   L("При антрален гастрит киселината расте.","In antral gastritis acid rises.")],
  expl:L("G&H гл. 67.","G&H ch. 67.")},
];
const EXP=[
 {q:L("Здрав на гладно: натисни „Мисъл за храна“. Отделя ли се киселина?","Healthy, fasting: press 'Thinking of food'. Is acid secreted?"),
  opts:[L("Не — в стомаха няма храна","No — the stomach is empty"),L("Да: HCl ≈2 → 7 mmol/h за 20 min чрез вагуса","Yes: HCl ≈2 → 7 mmol/h within 20 min via the vagus"),L("Да, повече, отколкото при хранене","Yes, more than with a meal")],a:1,set:{"pre": "fast", "ev": "think"},
  expl:L("ACh действа на париеталните и ECL клетките; гастринът почти не расте, защото pH остава < 2.","ACh acts on parietal and ECL cells; gastrin barely rises because pH stays < 2.")},
 {q:L("Здрав: натисни „Хранене“. Какво става с pH и гастрина на 30 min и на 2,5 h?","Healthy: press 'Meal'. What happens to pH and gastrin at 30 min and at 2.5 h?"),
  opts:[L("pH пада веднага под 1","pH drops below 1 at once"),L("На 30 min pH ≈5,3 и гастрин ≈83; на 2,5 h pH ≈1,9 и гастрин ≈21","At 30 min pH ≈5.3 and gastrin ≈83; at 2.5 h pH ≈1.9 and gastrin ≈21"),L("Гастринът не се променя","Gastrin does not change")],a:1,set:{"pre": "fast", "ev": "meal"},
  expl:L("Белтъците буферират и махат спирачката; при pH < 3 D клетките я връщат.","Proteins buffer and lift the brake; at pH < 3 D cells restore it.")},
 {q:L("H₂-блокер 70 % + „Хранене“. Колко е върхът на HCl?","H₂ blocker 70 % + 'Meal'. What is the HCl peak?"),
  opts:[L("≈16 mmol/h — без промяна","≈16 mmol/h — unchanged"),L("≈7 mmol/h — с около половината","≈7 mmol/h — about half"),"0"],a:1,set:{"pre": "fast", "sl": {"h2b": 70}, "ev": "meal"},
  expl:L("Без потенциране от хистамина. С ИПП 90 %: ≈1,7 mmol/h.","No histamine potentiation. With a PPI 90 %: ≈1.7 mmol/h.")},
 {q:L("Zollinger–Ellison: колко е pH в дуоденума?","Zollinger–Ellison: what is duodenal pH?"),
  opts:[L("≈7 — нормално","≈7 — normal"),L("≈1,7 — секретинът е максимален, но HCO₃⁻ (≈8,5 mmol/h) не стига","≈1.7 — secretin is maximal, but HCO₃⁻ (≈8.5 mmol/h) is not enough"),L("≈4,5","≈4.5")],a:1,set:{"pre": "zes"},
  expl:L("HCl ≈28 mmol/h; липазата спира → стеаторея.","HCl ≈28 mmol/h; lipase fails → steatorrhoea.")},
];
const gl=[
 {t:L("H⁺/K⁺-ATP-аза","H⁺/K⁺-ATPase"),re:"H⁺/K⁺-ATP-аз[а-я]*|протонн[а-я]* помп[а-я]*|ИПП|омепразол[а-я]*",d:L("Протонната помпа на париеталната клетка: един H⁺ навън срещу един K⁺ навътре за всеки ATP. Блокира се от ИПП (омепразол).","The parietal cell proton pump: one H⁺ out for one K⁺ in per ATP. Blocked by PPIs (omeprazole).")},
 {t:L("Гастрин","Gastrin"),re:"гастрин(?!ом)[а-я]*",d:L("Хормон на G клетките в антрума. Стимулира ECL и париеталните клетки и растежа на лигавицата.","Hormone of antral G cells. Stimulates ECL and parietal cells and mucosal growth.")},
 {t:L("Соматостатин","Somatostatin"),re:"соматостатин[а-я]*",d:L("Пептид на D клетките. При pH < 3 спира гастрина, хистамина и киселината.","D-cell peptide. At pH < 3 it stops gastrin, histamine and acid.")},
 {t:L("Секретин","Secretin"),re:"секретин[а-я]*",d:L("Хормон на S клетките в дуоденума при pH < 4,5. Стимулира HCO₃⁻ от каналчетата на панкреаса и жлъчните пътища.","Hormone of duodenal S cells at pH < 4.5. Stimulates HCO₃⁻ from pancreatic and biliary ducts.")},
 {t:L("Холецистокинин (CCK)","Cholecystokinin (CCK)"),re:"холецистокинин[а-я]*|CCK",d:L("Хормон на I клетките при мазнини и пептиди: ензими от панкреаса, съкращение на жлъчния мехур, по-бавно изпразване на стомаха.","I-cell hormone released by fat and peptides: pancreatic enzymes, gallbladder contraction, slower gastric emptying.")},
 {t:L("Алкален прилив","Alkaline tide"),re:"алкал[а-я]* прилив[а-я]*",d:L("HCO₃⁻, който париеталните клетки дават на кръвта, по един за всеки H⁺ — кръвта и урината след хранене са по-алкални.","HCO₃⁻ that parietal cells release to the blood, one per H⁺ — blood and urine are more alkaline after a meal.")},
 {t:"CFTR",re:"CFTR",d:L("Cl⁻ канал в апикалната мембрана на каналчетата, отварян от cAMP–PKA. Без него HCO₃⁻ не се секретира (муковисцидоза).","Apical Cl⁻ channel of duct cells, opened by cAMP–PKA. Without it HCO₃⁻ is not secreted (cystic fibrosis).")},
 {t:L("Синдром на Zollinger–Ellison","Zollinger–Ellison syndrome"),re:"Zollinger[–-]Ellison|Золингер[–-]Елисън|гастрином[а-я]*",d:L("Тумор, който отделя гастрин (гастрином): киселинна хиперсекреция, множествени язви, диария.","Gastrin-secreting tumour (gastrinoma): acid hypersecretion, multiple ulcers, diarrhoea.")},
 {t:L("Атрофичен гастрит","Atrophic gastritis"),re:"атрофич[а-я]* гастрит[а-я]*",d:L("Загуба на оксинтичните жлези (автоимунна или от H. pylori): ахлорхидрия, висок гастрин, дефицит на B₁₂.","Loss of oxyntic glands (autoimmune or H. pylori): achlorhydria, high gastrin, B₁₂ deficiency.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0; START = {}; EXTRA = {};
    const cfg = {
      key: ID, h2: L("Секреция и регулация: гастрин, секретин, CCK", "Secretion and regulation: gastrin, secretin, CCK"),
      lead: L("Стомахът и панкреасът се управляват от хормони и вагуса. Нахрани модела или само си помисли за храна, блокирай помпата или добави тумор. 1 s = 6 min.", "The stomach and pancreas are driven by hormones and the vagus. Feed the model or only think of food, block the pump or add a tumour. 1 s = 6 min."),
      ch: 330, cw: 640, speed: 6, dtmax: 0.5, hmax: 600, recdt: 2, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP, plots,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: v.l, f: v.f }])),
      init: p => { S.p = full(p); const st = START; START = {}; const q = Object.assign({}, S.p, st); S.s = M.init(q); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt; },
      rec: (s, p, t) => { const d = M.derived(S.s, S.p); return [t, d.pH, d.HCl, S.s.gas, S.s.sec, S.s.cck]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: `<span><i style="background:${C.H}"></i>H⁺ / HCl</span><span><i style="background:${C.hco}"></i>${T_(L("HCO₃⁻ · секретин", "HCO₃⁻ · secretin"))}</span><span><i style="background:${C.cl}"></i>Cl⁻</span><span><i style="background:${C.ach}"></i>ACh</span><span><i style="background:${C.gas}"></i>${T_(L("гастрин", "gastrin"))}</span><span><i style="background:${C.his}"></i>${T_(L("хистамин", "histamine"))}</span><span><i style="background:${C.cck}"></i>CCK</span><span><i style="background:${C.sst}"></i>${T_(L("соматостатин", "somatostatin"))}</span>`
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
  if (typeof STAGES !== "undefined") delete STAGES[ID];   // един 3D прозорец: новата сцена заменя стария органен изглед stgGS
  zRegister(ID, { name: L("Секреция и регулация: гастрин, секретин, CCK", "Secretion and regulation: gastrin, secretin, CCK"), view, tests, exp: EXP, gl, en: EN });
})();
