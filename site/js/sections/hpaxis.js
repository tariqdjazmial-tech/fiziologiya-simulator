/* ===== hpaxis: Оста хипоталамус – хипофиза – щитовидна жлеза — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/hpaxis/spec.json. Източници: Guyton & Hall гл. 76–77, ATA 2014, WHO 2007 (йод).
   Модел: TRH → TSH → T4/T3 с отрицателна обратна връзка (log-линеен), йодна ефективност, TRAb, обем на жлезата, ядрен ефект на T3.
   Време в дни; 1 s = 20 дни. */
(function () {
  "use strict";
  const ID = "hpaxis";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs hpaxis) ----------
  const M={
params0:()=>({trh:100,pit:100,dest:0,iod:150,trab:0,levo:0,
 TSH0:2,F40:16,F30:5,V0:15,P4:85,fabs:0.75,h4:7,h3:1,tTSH:0.5,tTRH:0.25,tV:60,tE:3,
 kp:4.6,kh:1.0,wT4:0.7,Ki:50,Kt:1,b:0.1,xab:6,f3:0.2,gx:0.5}),
init:p=>({TRH:100,TSH:p.TSH0,fT4:p.F40,fT3:p.F30,V:p.V0,E:1}),
derived(s,p){const cl=(x,a,b)=>Math.min(b,Math.max(a,x));
 const T4n=s.fT4/p.F40,T3n=s.fT3/p.F30,F=p.wT4*T4n+(1-p.wT4)*T3n;
 const xT=s.TSH/p.TSH0,xab=p.trab/100*p.xab,x=xT+xab;
 const iodf=Math.min(1,p.iod*(150+p.Ki)/(150*(p.iod+p.Ki)));
 const G=p.b+(1-p.b)*x*(1+p.Kt)/(x+p.Kt);
 const sec4=p.P4*(s.V/p.V0)*iodf*G,abs4=p.fabs*p.levo;
 const T4t=(sec4+abs4)/p.P4*p.F40,T3t=p.F30*(p.f3*sec4/p.P4+(1-p.f3)*T4n);
 const TRHt=cl(p.trh*Math.exp(-p.kh*(F-1)),0,400);
 const TSHt=cl(p.TSH0*p.pit/100*s.TRH/100*Math.exp(-p.kp*(F-1)),0,200);
 const Vt=p.V0*(1-p.dest/100)*cl(Math.pow(x,p.gx),0.3,5);
 const E=s.E,BMR=E<1?100-45*(1-E):100+100*Math.tanh(0.5*(E-1));
 const HR=cl(70+25*(E-1),45,140);
 return {T4n,T3n,F,x,xab,iodf,G,sec4,abs4,T4t,T3t,TRHt,TSHt,Vt,BMR,HR,goiter:s.V>25?1:0}},
step(s,p,dt){const d=this.derived(s,p),r=t=>1-Math.exp(-dt/t),L=Math.LN2;
 return {TRH:s.TRH+(d.TRHt-s.TRH)*r(p.tTRH),TSH:s.TSH+(d.TSHt-s.TSH)*r(p.tTSH),
  fT4:s.fT4+(d.T4t-s.fT4)*r(p.h4/L),fT3:s.fT3+(d.T3t-s.fT3)*r(p.h3/L),
  V:s.V+(d.Vt-s.V)*r(p.tV),E:s.E+(d.T3n-s.E)*r(p.tE)}}};
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = () => { const z = window.ZCc || {}; return { red: z.red || "#e03131", blue: z.blue || "#1c7ed6", lblue: "#4dabf7", vio: z.vio || "#7950f2", grape: "#9c36b5", orange: "#e8590c", orange2: "#f76707", coral: "#ff8a65", grey: "#868e96" }; };

  // ---------- СЪСТОЯНИЕ ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Здрав човек", "Healthy person"), set: {}, info: L("TSH ≈2 mU/L, fT₄ ≈16 pmol/L.", "TSH ≈2 mU/L, fT₄ ≈16 pmol/L.") },
    hashi: { n: L("Хашимото", "Hashimoto thyroiditis"), set: { dest: 92 }, info: L("Жлезата е разрушена: fT₄ пада, TSH расте многократно.", "The gland is destroyed: fT₄ falls, TSH rises many-fold.") },
    graves: { n: L("Базедова болест", "Graves disease"), set: { trab: 70 }, info: L("Антитела стимулират TSH рецептора: жлезата расте, fT₄ ↑, TSH ≈0.", "Antibodies stimulate the TSH receptor: the gland grows, fT₄ ↑, TSH ≈0.") },
    iod: { n: L("Йоден дефицит", "Iodine deficiency"), set: { iod: 10 }, info: L("Малко йод → малко T₄ → TSH ↑ → гуша, която отчасти компенсира.", "Little iodine → little T₄ → TSH ↑ → goitre that partly compensates.") },
    sec: { n: L("Вторичен хипотиреоидизъм", "Secondary hypothyroidism"), set: { pit: 5 }, info: L("Хипофизата не отделя TSH: fT₄ е нисък, а TSH е нисък или „нормален“.", "The pituitary fails to secrete TSH: fT₄ is low, TSH low or 'normal'.") }
  };
  const KEYS = ["iod", "dest", "trab", "levo", "pit"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "iod", label: L("Прием на йод", "Iodine intake"), min: 10, max: 500, step: 10, value: 150, unit: "µg/ден", hint: L("WHO: 150 µg/ден", "WHO: 150 µg/day") },
    { k: "dest", label: L("Разрушена тъкан (Хашимото)", "Destroyed tissue (Hashimoto)"), min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("100 % = атиреоза", "100 % = athyreosis") },
    { k: "trab", label: L("Стимулиращи антитела (TRAb)", "Stimulating antibodies (TRAb)"), min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("100 % ≈ 6× стимулация от TSH", "100 % ≈ 6× the TSH stimulation") },
    { k: "levo", label: L("Левотироксин", "Levothyroxine"), min: 0, max: 300, step: 25, value: 0, unit: "µg/ден", hint: L("пълна доза ≈1,6 µg/kg", "full dose ≈1.6 µg/kg") },
    { k: "pit", label: L("Хипофиза (тиреотрофи)", "Pituitary (thyrotrophs)"), min: 0, max: 150, step: 5, value: 100, unit: "%", hint: L("0 % = хипопитуитаризъм", "0 % = hypopituitarism") }
  ];
  const TX = {
    axis: L("Оста", "The axis"), trh: L("TRH (хипоталамус)", "TRH (hypothalamus)"), tsh: L("TSH (хипофиза)", "TSH (pituitary)"), ft4: L("fT₄ (жлеза)", "fT₄ (gland)"), ft3: L("fT₃", "fT₃"),
    fb: L("отрицателна обратна връзка", "negative feedback"), norm: L("норма", "normal"),
    vol: L("Обем на жлезата", "Gland volume"), bmr: L("Основна обмяна", "Basal metabolic rate"), hr: L("Пулс", "Heart rate"),
    goit: L("гуша", "goitre"), days: L("време, дни", "time, days"), pct: L("% от нормата", "% of normal"), tsh2: L("TSH, log₁₀ (mU/L)", "TSH, log₁₀ (mU/L)"), ft4y: L("fT₄, pmol/L", "fT₄, pmol/L")
  };
  const U = { mL: L("mL", "mL"), bpm: L("/min", "/min"), day: L("дни", "days") };
  const LG = v => Math.log10(Math.max(0.01, v));
  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), c = C(), F = "Commissioner, sans-serif";
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    g.font = "600 12px " + F; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(T_(TX.axis), 20, 20);
    const BW = 160, X0 = 20;
    const bar = (y, v01, lo01, hi01, col, h) => {
      g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(X0, y, BW, h);
      g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(X0 + lo01 * BW, y - 2, (hi01 - lo01) * BW, h + 4);
      g.fillStyle = col; g.fillRect(X0, y, Math.max(1, Math.min(1, v01) * BW), h);
      g.fillStyle = "rgba(255,255,255,.95)"; g.fillRect(X0 + Math.min(1, v01) * BW - 1, y - 3, 3, h + 6);
    };
    const cl01 = x => Math.max(0, Math.min(1, x));
    const rows = [
      { y: 34, name: TX.trh, col: c.vio, v: s.TRH, v01: cl01(s.TRH / 200), lo: .35, hi: .65, txt: f(s.TRH, 0) + " %" },
      { y: 124, name: TX.tsh, col: c.blue, v: s.TSH, v01: cl01((LG(s.TSH) + 1) / 3), lo: (LG(0.4) + 1) / 3, hi: (LG(4.5) + 1) / 3, txt: f(s.TSH, s.TSH < 1 ? 2 : 1) + " mU/L" },
      { y: 214, name: TX.ft4, col: c.orange2, v: s.fT4, v01: cl01(s.fT4 / 40), lo: 10 / 40, hi: 23 / 40, txt: f(s.fT4, 1) + " pmol/L" }
    ];
    rows.forEach((r, i) => {
      g.font = "600 12px " + F; g.fillStyle = "rgba(255,255,255,.8)"; g.fillText(T_(r.name), X0, r.y);
      bar(r.y + 8, r.v01, r.lo, r.hi, r.col, 14);
      g.font = "600 14px " + F; g.fillStyle = "rgba(255,255,255,.95)"; g.fillText(r.txt, X0 + BW + 12, r.y + 21);
      if (i < 2) { const ax = X0 + 95, ay = r.y + 36; g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 2; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax, ay + 40); g.stroke();
        g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.moveTo(ax, ay + 48); g.lineTo(ax - 5, ay + 38); g.lineTo(ax + 5, ay + 38); g.closePath(); g.fill(); }
    });
    // fT3
    g.font = "11px " + F; g.fillStyle = "rgba(255,255,255,.7)"; g.fillText(T_(TX.ft3), X0, 262);
    bar(266, cl01(s.fT3 / 15), 3.1 / 15, 6.8 / 15, c.coral, 8);
    g.font = "600 12px " + F; g.fillStyle = "rgba(255,255,255,.9)"; g.fillText(f(s.fT3, 1) + " pmol/L", X0 + BW + 12, 274);
    g.font = "10px " + F; g.fillStyle = "rgba(255,255,255,.5)"; g.textAlign = "right"; g.fillText("▮ " + T_(TX.norm), X0 + BW, 20); g.textAlign = "left";
    // обратна връзка: дебелина ∝ сигнала fT4/fT3
    const lw = 1 + Math.min(3, d.F) * 3.2, ax = 352;
    g.strokeStyle = c.red; g.fillStyle = c.red; g.globalAlpha = .35 + .5 * Math.min(1, d.F / 1.5); g.lineWidth = lw; g.setLineDash([7, 4]);
    g.beginPath(); g.moveTo(X0 + BW + 120, 225); g.lineTo(ax, 225); g.lineTo(ax, 50); g.lineTo(X0 + BW + 120, 50); g.moveTo(ax, 140); g.lineTo(X0 + BW + 120, 140); g.stroke();
    g.setLineDash([]); [50, 140].forEach(y => { g.beginPath(); g.moveTo(X0 + BW + 118, y); g.lineTo(X0 + BW + 128, y - 6); g.lineTo(X0 + BW + 128, y + 6); g.closePath(); g.fill(); });
    g.globalAlpha = 1; g.font = "600 11px " + F; g.fillStyle = c.red; g.textAlign = "center"; g.fillText("⊖", ax - 12, 100); g.fillText(f(d.F, 2) + "×", ax - 12, 200); g.textAlign = "left";
    // --- дясно: изходи ---
    const bx = 400, bw = 220;
    const outs = [
      [TX.vol, s.V / 50, f(s.V, 1) + " " + T_(U.mL), s.V > 25 ? c.red : s.V > 18 ? c.orange : c.coral, 0, [18 / 50, 25 / 50]],
      [TX.bmr, d.BMR / 200, f(d.BMR, 0) + " %", c.orange2, 0, [100 / 200]],
      [TX.hr, (d.HR - 40) / 100, f(d.HR, 0) + " " + T_(U.bpm), c.lblue, 0, [30 / 100]]
    ];
    outs.forEach((r, i) => { const y = 50 + i * 70;
      g.font = "12px " + F; g.fillStyle = "rgba(255,255,255,.7)"; g.fillText(T_(r[0]), bx, y);
      g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(bx, y + 8, bw, 12); g.fillStyle = r[3]; g.fillRect(bx, y + 8, Math.max(1, cl01(r[1]) * bw), 12);
      r[5].forEach(m => { g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(bx + m * bw, y + 5, 2, 18); });
      g.font = "600 14px " + F; g.fillStyle = "rgba(255,255,255,.95)"; g.fillText(r[2], bx, y + 42); });
    g.font = "10px " + F; g.fillStyle = "rgba(255,255,255,.5)"; g.fillText("18", bx + 18 / 50 * bw - 5, 90); g.fillText("25", bx + 25 / 50 * bw - 5, 90);
    if (s.V > 18) { g.font = "600 11px " + F; g.fillStyle = s.V > 25 ? c.red : c.orange; g.textAlign = "right"; g.fillText(T_(TX.goit), bx + bw, 42); g.textAlign = "left"; }
  }
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    const a = [[L("TRH", "TRH"), f(s.TRH, 0) + " %"], [L("TSH", "TSH"), f(s.TSH, s.TSH < 1 ? 2 : 1) + " mU/L"], [L("Свободен T₄", "Free T₄"), f(s.fT4, 1) + " pmol/L"], [L("Свободен T₃", "Free T₃"), f(s.fT3, 1) + " pmol/L"],
      [L("Обем на жлезата", "Gland volume"), f(s.V, 1) + " mL"], [L("Основна обмяна", "Basal metabolic rate"), f(d.BMR, 0) + " %"], [L("Пулс", "Heart rate"), f(d.HR, 0) + " /min"],
      [L("Прием на йод", "Iodine intake"), f(P.iod, 0) + " µg/ден"], [L("Ефект на T₃ в тъканите", "Tissue T₃ effect"), f(s.E, 2) + "×"]];
    return a.map(x => [T_(x[0]), x[1].replace("µg/ден", "µg/" + T_(L("ден", "day"))).replace("/min", "/" + "min")]);
  }
  function note() {
    const s = S.s, lo = s.fT4 < 10, hi = s.fT4 > 23, tl = s.TSH < 0.4, th = s.TSH > 4.5;
    if (lo && th) return T_(L("fT₄ нисък, TSH висок: първичен хипотиреоидизъм — жлезата не стига, хипофизата реагира правилно. Обменът и пулсът падат.", "Low fT₄, high TSH: primary hypothyroidism — the gland falls short, the pituitary responds correctly. Metabolism and heart rate fall."));
    if (lo && !th) return T_(L("fT₄ нисък, а TSH не е повишен: централен (вторичен или третичен) хипотиреоидизъм — проблемът е над жлезата.", "Low fT₄ with TSH not raised: central (secondary or tertiary) hypothyroidism — the problem is above the gland."));
    if (hi && tl) return T_(L("fT₄ висок, TSH потиснат: тиреотоксикоза. При Базедова болест антителата заобикалят обратната връзка и жлезата расте.", "High fT₄, suppressed TSH: thyrotoxicosis. In Graves disease the antibodies bypass the feedback and the gland grows."));
    if (s.V > 25) return T_(L("Гуша (>25 mL): TSH расте жлезата. Така йодният дефицит се компенсира отчасти — fT₄ може да е почти нормален.", "Goitre (>25 mL): TSH makes the gland grow. Iodine deficiency is partly compensated this way — fT₄ may be near normal."));
    if (tl && !hi) return T_(L("TSH е ниско при нормален fT₄: субклинична тиреотоксикоза или прекомерна заместваща доза.", "Low TSH with normal fT₄: subclinical thyrotoxicosis or an excessive replacement dose."));
    return T_(L("Норма: log-линейна обратна връзка — малка промяна на fT₄ променя TSH многократно. Затова TSH е най-чувствителният показател.", "Normal: log-linear feedback — a small change in fT₄ changes TSH many-fold. TSH is therefore the most sensitive marker."));
  }
  const win = h => { const T = Math.max(120, Math.ceil((h.length ? h[h.length - 1][0] : 0) / 30) * 30); return [Math.max(0, T - 360), T]; };
  const plots = [
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: -1, ymax: 2.3, xlabel: T_(TX.days), ylabel: T_(TX.tsh2),
        series: [{ x, y: h.map(a => LG(a[1])), color: C().blue, width: 2.4 }], hlines: [{ y: LG(0.4), color: C().grey, label: "0,4" }, { y: LG(4.5), color: C().grey, label: "4,5" }] }; } },
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]), all = h.map(a => a[2]);
        return { xmin: w[0], xmax: w[1], ymin: 0, ymax: Math.max(30, Math.ceil(Math.max(20, ...all) / 10) * 10), xlabel: T_(TX.days), ylabel: T_(TX.ft4y),
        series: [{ x, y: all, color: C().orange2, width: 2.4 }], hlines: [{ y: 10, color: C().grey, label: "10" }, { y: 23, color: C().grey, label: "23" }] }; } }
  ];
  /*GEN:BEGIN*/
const tests=[
 {q:L("Какъв дял от хормоните, които жлезата секретира, е T₄?","What share of the hormone secreted by the gland is T₄?"),
  opts:["≈7 %","≈50 %","≈93 %","≈100 %"],a:2,lvl:"R",stg:5,
  why:[L("Това е делът на T₃.","That is the T₃ share."),
   L("Не; преобладава T₄.","No; T₄ dominates."),
   L("Вярно.","Correct."),
   L("Малка част е T₃.","A small part is T₃.")],
  expl:L("G&H гл. 77: ≈93 % T₄ и ≈7 % T₃.","G&H ch. 77: ≈93 % T₄ and ≈7 % T₃.")},
 {q:L("Как TRH стига до предния дял на хипофизата?","How does TRH reach the anterior pituitary?"),
  opts:[L("По аксоните до задния дял","Along axons to the posterior lobe"),L("По хипоталамо-хипофизните портални вени","Via the hypothalamic-hypophysial portal veins"),L("През ликвора","Through the CSF"),L("С общото кръвообращение","Via the general circulation")],a:1,lvl:"R",stg:2,
  why:[L("Така стигат ADH и окситоцин.","That is the route of ADH and oxytocin."),
   L("Вярно: директно и неразреден.","Correct: directly and undiluted."),
   L("Не.","No."),
   L("Би се разредил многократно.","It would be diluted many-fold.")],
  expl:L("Порталните вени носят TRH от срединното възвишение до предния дял.","Portal veins carry TRH from the median eminence to the anterior lobe.")},
 {q:L("Кой белтък внася йодида от кръвта в тироцита?","Which protein brings iodide from blood into the thyrocyte?"),
  opts:[L("Пендрин","Pendrin"),L("Na⁺/I⁻ симпортер (NIS)","Na⁺/I⁻ symporter (NIS)"),L("Тиреоидна пероксидаза","Thyroid peroxidase"),L("Тиреоглобулин","Thyroglobulin")],a:1,lvl:"R",stg:5,
  why:[L("Пендринът изнася I⁻ апикално в колоида.","Pendrin exports I⁻ apically into the colloid."),
   L("Вярно: 2 Na⁺ + 1 I⁻.","Correct: 2 Na⁺ + 1 I⁻."),
   L("TPO окислява йода в колоида.","TPO oxidises iodine in the colloid."),
   L("Това е матрицата за хормона.","That is the hormone scaffold.")],
  expl:L("NIS концентрира йодида ≈30 пъти (до 250) — „йоден капан“.","NIS concentrates iodide ≈30-fold (up to 250) — the 'iodide trap'.")},
 {q:L("Защо TSH пада толкова рязко, когато свободният T₄ се покачи?","Why does TSH fall so steeply when free T₄ rises?"),
  opts:[L("Зависимостта е лог-линейна: ×2 fT₄ ≈ ÷100 TSH","The relation is log-linear: ×2 fT₄ ≈ ÷100 TSH"),L("T₄ разгражда TSH в кръвта","T₄ degrades TSH in blood"),L("Бъбреците изхвърлят TSH","The kidneys excrete TSH"),L("TSH се свързва с TBG","TSH binds to TBG")],a:0,lvl:"U",stg:3,
  why:[L("Вярно: малка промяна на T₄ → голяма промяна на TSH.","Correct: a small T₄ change → a large TSH change."),
   L("Не.","No."),
   L("Клирънсът на TSH не зависи от T₄.","TSH clearance does not depend on T₄."),
   L("TBG свързва T₄, не TSH.","TBG binds T₄, not TSH.")],
  expl:L("Затова TSH е най-чувствителният скринингов тест за функцията на жлезата.","That is why TSH is the most sensitive screening test of thyroid function.")},
 {q:L("Защо ефектът на T₄ върху обмяната започва след 2–3 дни?","Why does T₄'s effect on metabolism start only after 2–3 days?"),
  opts:[L("Действа чрез транскрипция и синтез на нови белтъци","It acts via transcription and new protein synthesis"),L("T₄ се абсорбира бавно","T₄ is absorbed slowly"),L("Трябва да се натрупа в мастната тъкан","It must accumulate in fat"),L("Чака да се покачи TSH","It waits for TSH to rise")],a:0,lvl:"U",stg:6,
  why:[L("Вярно: T₄ → T₃ → ядрен рецептор → иРНК → белтъци.","Correct: T₄ → T₃ → nuclear receptor → mRNA → proteins."),
   L("Латентността е и при венозно въвеждане.","The latency exists even after IV injection."),
   L("Не.","No."),
   L("T₄ потиска TSH.","T₄ suppresses TSH.")],
  expl:L("G&H: латентен период 2–3 дни, максимум след 10–12 дни.","G&H: latent period 2–3 days, peak after 10–12 days.")},
 {q:L("Защо при йоден дефицит жлезата расте?","Why does the gland grow in iodine deficiency?"),
  opts:[L("Йодът пряко потиска растежа на лимфоцитите","Iodine directly inhibits lymphocyte growth"),L("Антитела стимулират рецептора","Antibodies stimulate the receptor"),L("Лимфоцитна инфилтрация","Lymphocytic infiltration"),L("Малко T₄ → TSH расте → хиперплазия (гуша)","Little T₄ → TSH rises → hyperplasia (goitre)")],a:3,lvl:"U",stg:4,
  why:[L("Не.","No."),
   L("Това е Базедова болест.","That is Graves disease."),
   L("Това е Хашимото.","That is Hashimoto."),
   L("Вярно: компенсация чрез обратната връзка.","Correct: compensation via feedback.")],
  expl:L("По-голямата жлеза улавя повече от оскъдния йод — гушата е отчасти компенсация.","A larger gland traps more of the scarce iodine — the goitre is partly compensatory.")},
 {q:L("Защо TSH се проверява 6–8 седмици след смяна на дозата левотироксин?","Why is TSH checked 6–8 weeks after a levothyroxine dose change?"),
  opts:[L("TSH има полуживот 6 седмици","TSH has a 6-week half-life"),L("Таблетката се абсорбира седмици","The tablet is absorbed over weeks"),L("T₄ има полуживот ≈7 дни; равновесие след ≈5 полуживота","T₄ half-life ≈7 days; steady state after ≈5 half-lives"),L("Хипофизата се възстановява след година","The pituitary recovers after a year")],a:2,lvl:"U",stg:7,
  why:[L("TSH живее ≈1 h.","TSH lives ≈1 h."),
   L("Абсорбцията е за часове.","Absorption takes hours."),
   L("Вярно.","Correct."),
   L("Не.","No.")],
  expl:L("5 × 7 дни ≈ 5 седмици до новото стабилно ниво на T₄, после TSH е надежден.","5 × 7 days ≈ 5 weeks to the new T₄ steady state; then TSH is reliable.")},
 {q:L("Жена, 45 г.: умора, зиморничавост, запек, наддаване. TSH 28 mU/L, fT₄ 7 pmol/L. Къде е проблемът?","Woman, 45: fatigue, cold intolerance, constipation, weight gain. TSH 28 mU/L, fT₄ 7 pmol/L. Where is the problem?"),
  opts:[L("Хипофизата","The pituitary"),L("Хипоталамусът","The hypothalamus"),L("Щитовидната жлеза — първичен хипотиреоидизъм","The thyroid — primary hypothyroidism"),L("Периферна резистентност към T₃","Peripheral T₃ resistance")],a:2,lvl:"A",stg:1,
  why:[L("Тогава TSH не би бил висок.","TSH would not be high."),
   L("Тогава TSH не би бил висок.","TSH would not be high."),
   L("Вярно: нисък T₄ + висок TSH.","Correct: low T₄ + high TSH."),
   L("Тогава fT₄ би бил висок.","fT₄ would then be high.")],
  expl:L("Най-честа причина е тиреоидит на Хашимото; хипофизата реагира правилно.","The commonest cause is Hashimoto thyroiditis; the pituitary responds correctly.")},
 {q:L("Мъж след операция на хипофизен аденом: fT₄ 8 pmol/L, TSH 1,1 mU/L. Извод?","Man after pituitary adenoma surgery: fT₄ 8 pmol/L, TSH 1.1 mU/L. Conclusion?"),
  opts:[L("Вторичен (централен) хипотиреоидизъм","Secondary (central) hypothyroidism"),L("Нормално — TSH е в нормата","Normal — TSH is in range"),L("Първичен хипотиреоидизъм","Primary hypothyroidism"),L("Хипертиреоидизъм","Hyperthyroidism")],a:0,lvl:"A",stg:3,
  why:[L("Вярно: при нисък T₄ TSH трябваше да е висок.","Correct: with low T₄, TSH should be high."),
   L("„Нормалният“ TSH е неадекватно нисък.","The 'normal' TSH is inappropriately low."),
   L("Тогава TSH би бил висок.","TSH would then be high."),
   L("fT₄ е нисък.","fT₄ is low.")],
  expl:L("При централна причина TSH не е надежден — следи се fT₄.","In central disease TSH is unreliable — follow fT₄.")},
 {q:L("Жена, 30 г.: сърцебиене, отслабване, екзофталм, дифузна гуша. TSH <0,01, fT₄ 48 pmol/L. Механизъм?","Woman, 30: palpitations, weight loss, exophthalmos, diffuse goitre. TSH <0.01, fT₄ 48 pmol/L. Mechanism?"),
  opts:[L("TSH-секретиращ аденом","TSH-secreting adenoma"),L("Йоден дефицит","Iodine deficiency"),L("Прием на левотироксин","Levothyroxine intake"),L("Антитела, стимулиращи TSH рецептора","Antibodies stimulating the TSH receptor")],a:3,lvl:"A",stg:4,
  why:[L("Тогава TSH би бил висок.","TSH would then be high."),
   L("Дава нисък T₄.","It gives low T₄."),
   L("Няма екзофталм; жлезата е малка.","No exophthalmos; the gland is small."),
   L("Вярно: Базедова болест.","Correct: Graves disease.")],
  expl:L("Антителата имитират TSH; високият T₄ потиска собствения TSH почти до нула.","The antibodies mimic TSH; high T₄ suppresses own TSH almost to zero.")},
 {q:L("Здрав човек тайно взема 200 µg левотироксин дневно. Какво се очаква след 3 месеца?","A healthy person secretly takes 200 µg levothyroxine daily. What is expected after 3 months?"),
  opts:[L("TSH ↑ и голяма жлеза","TSH ↑ and a large gland"),L("TSH ↓, fT₄ ↑, малка жлеза","TSH ↓, fT₄ ↑, small gland"),"TSH ↓, fT₄ ↓",L("Нормален TSH и гуша","Normal TSH and goitre")],a:1,lvl:"A",stg:7,
  why:[L("Обратното.","The opposite."),
   L("Вярно: без TSH жлезата атрофира.","Correct: without TSH the gland atrophies."),
   L("fT₄ е висок от таблетката.","fT₄ is high from the tablet."),
   L("TSH е потиснат.","TSH is suppressed.")],
  expl:L("Екзогенна тиреотоксикоза: потиснат TSH, малка жлеза (и нисък тиреоглобулин).","Exogenous thyrotoxicosis: suppressed TSH, small gland (and low thyroglobulin).")},
 {q:L("След тиреоидектомия на левотироксин: TSH 1,8, fT₄ 20, fT₃ 3,9 pmol/L. Защо fT₃ е нисък спрямо fT₄?","After thyroidectomy on levothyroxine: TSH 1.8, fT₄ 20, fT₃ 3.9 pmol/L. Why is fT₃ low relative to fT₄?"),
  opts:[L("Целият T₃ идва от периферна дейодинация — липсва секрецията му от жлезата","All T₃ comes from peripheral deiodination — gland T₃ secretion is missing"),L("Левотироксинът блокира дейодиназата","Levothyroxine blocks deiodinase"),L("Лабораторна грешка","Lab error"),L("T₃ се губи с урината","T₃ is lost in urine")],a:0,lvl:"A",stg:6,
  why:[L("Вярно: ≈20 % от T₃ нормално се секретира от жлезата.","Correct: ≈20 % of T₃ is normally secreted by the gland."),
   L("Не я блокира.","It does not block it."),
   L("Типична находка.","A typical finding."),
   L("Не.","No.")],
  expl:L("При заместване само с T₄ съотношението fT₃/fT₄ е по-ниско; TSH е в нормата.","With T₄-only replacement the fT₃/fT₄ ratio is lower; TSH is normal.")},
];
const EXP=[
 {q:L("Пусни „Хашимото“. Какво става с TSH?","Run 'Hashimoto thyroiditis'. What happens to TSH?"),
  opts:[L("Пада","It falls"),L("Покачва се многократно","It rises many-fold"),L("Не се променя","No change")],a:1,set:{"pre": "hashi"},
  expl:L("Малко T₄ → спирачката отпада → TSH расте. Висок TSH при нисък T₄ = първичен хипотиреоидизъм.","Little T₄ → the brake is released → TSH rises. High TSH with low T₄ = primary hypothyroidism.")},
 {q:L("Пусни „Базедова болест“. Какви са fT₄ и TSH?","Run 'Graves disease'. What are fT₄ and TSH?"),
  opts:["fT₄ ↑, TSH ↑",L("fT₄ ↑, TSH почти 0","fT₄ ↑, TSH almost 0"),"fT₄ ↓, TSH ↑"],a:1,set:{"pre": "graves"},
  expl:L("Антителата стимулират жлезата без хипофизата; високият T₄ потиска TSH.","Antibodies drive the gland without the pituitary; high T₄ suppresses TSH.")},
 {q:L("Пусни „Вторичен хипотиреоидизъм“. Как изглеждат изследванията?","Run 'Secondary hypothyroidism'. What do the tests show?"),
  opts:["fT₄ ↓, TSH ↑",L("fT₄ ↓, TSH нисък или нормален","fT₄ ↓, TSH low or normal"),"fT₄ ↑, TSH ↓"],a:1,set:{"pre": "sec"},
  expl:L("Жлезата е здрава, но не я стимулира никой — и двата хормона са ниски.","The gland is healthy but unstimulated — both hormones are low.")},
 {q:L("Пусни „Йоден дефицит“ и гледай месеци. Какво правят жлезата и TSH?","Run 'Iodine deficiency' and watch for months. What do the gland and TSH do?"),
  opts:[L("Жлезата атрофира, TSH пада","The gland atrophies, TSH falls"),L("Жлезата расте; TSH първо скача, после отчасти спада","The gland grows; TSH first jumps, then partly falls"),L("Нищо не се променя","Nothing changes")],a:1,set:{"pre": "iod"},
  expl:L("Гушата улавя повече йод и отчасти компенсира, затова TSH спада от пика, но остава висок.","The goitre traps more iodine and partly compensates, so TSH falls from its peak but stays high.")},
 {q:L("Здрав човек, левотироксин 200 µg/ден. Какво прави жлезата за 3–4 месеца?","Healthy person, levothyroxine 200 µg/day. What does the gland do over 3–4 months?"),
  opts:[L("Расте","It grows"),L("Смалява се — TSH е потиснат","It shrinks — TSH is suppressed"),L("Не се променя","No change")],a:1,set:{"pre": "norm", "sl": {"levo": 200}},
  expl:L("Без TSH стимул жлезата атрофира; fT₄ е над нормата, TSH <0,1.","Without TSH stimulation the gland atrophies; fT₄ is above range, TSH <0.1.")},
];
const gl=[
 {t:"TRH",re:"TRH|тиреотропин-освобождаващ[а-я]* хормон",d:L("Хипоталамусен трипептид; по порталните вени стимулира тиреотрофите.","Hypothalamic tripeptide; via portal veins it stimulates thyrotrophs.")},
 {t:"TSH",re:"TSH|тиреотропин[а-я]*",d:L("Хормон на предния дял; чрез cAMP стимулира жлезата. Норма 0,4–4,5 mU/L.","Anterior pituitary hormone; stimulates the gland via cAMP. Normal 0.4–4.5 mU/L.")},
 {t:L("Тироксин (T₄)","Thyroxine (T₄)"),re:"тироксин[а-я]*|T₄|T4",d:L("Главният секретиран хормон (≈93 %), прохормон; t½ ≈7 дни.","Main secreted hormone (≈93 %), a prohormone; t½ ≈7 days.")},
 {t:L("Трийодтиронин (T₃)","Triiodothyronine (T₃)"),re:"трийодтиронин[а-я]*|T₃|T3",d:L("Активният хормон; идва главно от T₄ в тъканите.","The active hormone; mostly formed from T₄ in tissues.")},
 {t:L("Портална система","Portal system"),re:"портал[а-я]* (систем|вен|съд)[а-я]*",d:L("Капиляри → вени по стъблото → капиляри в предния дял.","Capillaries → stalk veins → anterior-lobe capillaries.")},
 {t:L("Na⁺/I⁻ симпортер","Na⁺/I⁻ symporter"),re:"симпортер[а-я]*|NIS|йоден капан",d:L("Внася 2 Na⁺ + 1 I⁻ в тироцита; концентрира йода ≈30×.","Imports 2 Na⁺ + 1 I⁻ into the thyrocyte; concentrates iodide ≈30×.")},
 {t:L("Тиреоглобулин","Thyroglobulin"),re:"тиреоглобулин[а-я]*",d:L("Белтък на колоида с ≈70 тирозина — матрица за T₄ и T₃.","Colloid protein with ≈70 tyrosines — scaffold for T₄ and T₃.")},
 {t:L("Тиреоидна пероксидаза","Thyroid peroxidase"),re:"пероксидаз[а-я]*|TPO",d:L("Йодира и спряга тирозините; мишена на тиреостатиците.","Iodinates and couples tyrosines; target of antithyroid drugs.")},
 {t:L("Дейодиназа","Deiodinase"),re:"дейодиназ[а-я]*",d:L("Откъсва йод от T₄ и образува активния T₃.","Removes iodine from T₄ to form active T₃.")},
 {t:L("Гуша","Goitre"),re:"гуш[аи]",d:L("Увеличена жлеза (>18 mL при жени, >25 mL при мъже).","Enlarged gland (>18 mL women, >25 mL men).")},
 {t:L("Базедова болест","Graves disease"),re:"Базедов[а-я]* болест|Грейвс",d:L("Антитела стимулират TSH рецептора: хипертиреоидизъм, гуша, екзофталм.","Antibodies stimulate the TSH receptor: hyperthyroidism, goitre, exophthalmos.")},
 {t:L("Тиреоидит на Хашимото","Hashimoto thyroiditis"),re:"Хашимото",d:L("Автоимунно разрушаване на жлезата — най-честият първичен хипотиреоидизъм.","Autoimmune destruction of the gland — the commonest primary hypothyroidism.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0;
    const c = C();
    const cfg = {
      key: ID, h2: L("Оста хипоталамус – хипофиза – щитовидна жлеза", "Hypothalamic–pituitary–thyroid axis"),
      lead: L("Три етажа и отрицателна обратна връзка: TRH → TSH → T₄/T₃. Повреди един етаж и виж как се променят TSH и fT₄. 1 s = 20 дни.", "Three floors and negative feedback: TRH → TSH → T₄/T₃. Damage one floor and watch TSH and fT₄ change. 1 s = 20 days."),
      ch: 300, cw: 640, speed: 20, dtmax: 0.5, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP, plots, recdt: 2,
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = M.step(S.s, S.p, dt); S.t += dt; },
      rec: (s, p, t) => [t, S.s.TSH, S.s.fT4],
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: `<span><i style="background:${c.vio}"></i>TRH</span><span><i style="background:${c.blue}"></i>TSH</span><span><i style="background:${c.orange2}"></i>fT₄ / ${T_(TX.bmr)}</span><span><i style="background:${c.coral}"></i>fT₃ / ${T_(TX.vol)}</span><span><i style="background:${c.red}"></i>${T_(TX.fb)}</span><span><i style="background:${c.lblue}"></i>${T_(TX.hr)}</span>`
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
  // ---------- ТЕОРИЯ (цел → норма → механизъм → регулация → клиника → запомни); старите раздели за другите оси остават ----------
  const li = a => "<ul>" + a.map(x => `<li>${x}</li>`).join("") + "</ul>";
  const ol = a => "<ol>" + a.map(x => `<li>${x}</li>`).join("") + "</ol>";
  const OLD = (typeof BOOK !== "undefined" && BOOK[ID] && BOOK[ID].secs) || [];
  const oldSec = h => OLD.find(s => s.h === h);
  const figOf = h => { const s = oldSec(h); return s && s.fig ? { fig: s.fig } : {}; };
  const KEEP = ["Хипоталамусът и двата дяла на хипофизата", "Хормоните на предния дял", "Оста CRH – ACTH – кортизол", "Растежен хормон и IGF-1", "Пролактин и задният дял"];
  const book = {
    title: L("Оста хипоталамус – хипофиза – щитовидна жлеза", "Hypothalamic–pituitary–thyroid axis"),
    lead: L("Щитовидната жлеза задава скоростта на обмяната във всяка клетка, но колко хормон да отдели решава хипофизата чрез TSH, а нея — хипоталамусът чрез TRH. Отрицателната обратна връзка държи свободния T₄ в тесни граници. По Guyton & Hall, гл. 76–77.",
      "The thyroid sets the metabolic rate of every cell, but how much hormone it releases is decided by the pituitary through TSH, and the pituitary is driven by the hypothalamus through TRH. Negative feedback keeps free T₄ within narrow limits. After Guyton & Hall, ch. 76–77."),
    adv: L("Guyton & Hall, 14 изд., гл. 76–77; ATA 2014 (левотироксин); WHO 2007 (йод)", "Guyton & Hall, 14th ed., ch. 76–77; ATA 2014 (levothyroxine); WHO 2007 (iodine)"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да разбереш как TRH, TSH и T₄/T₃ се държат взаимно в равновесие, защо TSH е най-чувствителният показател за функцията на жлезата и как по двойката TSH – fT₄ се разпознава къде е нарушението: в жлезата, в хипофизата или в хипоталамуса.",
        "To understand how TRH, TSH and T₄/T₃ hold each other in balance, why TSH is the most sensitive marker of thyroid function, and how the TSH – fT₄ pair shows where the disorder lies: in the gland, the pituitary or the hypothalamus.") + "</p>" },
      { h: L("Норма", "Normal values"), html: li([
        L("TSH 0,4–4,5 mU/L; свободен T₄ (fT₄) 10–23 pmol/L (≈ 0,8–1,8 ng/dL); свободен T₃ (fT₃) ≈ 3,1–6,8 pmol/L.", "TSH 0.4–4.5 mU/L; free T₄ (fT₄) 10–23 pmol/L (≈ 0.8–1.8 ng/dL); free T₃ (fT₃) ≈ 3.1–6.8 pmol/L."),
        L("Жлезата отделя ≈ 80–100 µg T₄ дневно; T₃ е само ≈ 7 % от секрецията. Около 80 % от T₃ в кръвта се образува в тъканите от T₄.", "The gland releases ≈ 80–100 µg of T₄ per day; T₃ is only ≈ 7 % of the secretion. About 80 % of circulating T₃ is made in the tissues from T₄."),
        L("Над 99 % от хормоните в плазмата са свързани с белтъци (тироксин-свързващ глобулин ≈ 70 %, транстиретин, албумин). Свободни са ≈ 0,03 % от T₄ и ≈ 0,3 % от T₃.", "Over 99 % of plasma thyroid hormone is protein-bound (thyroxine-binding globulin ≈ 70 %, transthyretin, albumin). Only ≈ 0.03 % of T₄ and ≈ 0.3 % of T₃ is free."),
        L("Полуживот: T₄ ≈ 7 дни, T₃ ≈ 1 ден. Затова новото равновесие след промяна на дозата идва след 6–8 седмици.", "Half-life: T₄ ≈ 7 days, T₃ ≈ 1 day. That is why a new steady state after a dose change takes 6–8 weeks."),
        L("Обем на жлезата ≈ 10–18 mL при жените и до 25 mL при мъжете; над 25 mL е гуша. Нужда от йод: 150 µg/ден (при бременност 250 µg/ден).", "Gland volume ≈ 10–18 mL in women and up to 25 mL in men; above 25 mL is a goitre. Iodine requirement: 150 µg/day (250 µg/day in pregnancy).")]) },
      { h: L("Механизъм: синтез във фоликула", "Mechanism: synthesis in the follicle"), html: "<p>" + L("Фоликулът е един слой клетки около колоид, пълен с тиреоглобулин (≈ 70 тирозинови остатъка на молекула). Стъпките (виж 3D модела):",
        "The follicle is a single layer of cells around colloid filled with thyroglobulin (≈ 70 tyrosine residues per molecule). The steps (see the 3D model):") + "</p>" + ol([
        L("Йоден капан: Na⁺/I⁻ симпортерът (NIS) на базалната мембрана внася 2 Na⁺ с 1 I⁻ и концентрира йодида ≈ 30 пъти (до 250 пъти при стимулация). Енергията идва от Na⁺/K⁺-ATP-азата.", "Iodide trap: the Na⁺/I⁻ symporter (NIS) on the basal membrane brings in 2 Na⁺ with 1 I⁻ and concentrates iodide ≈ 30-fold (up to 250-fold when stimulated). The energy comes from the Na⁺/K⁺-ATPase."),
        L("Пендринът на апикалната мембрана пренася йодида в колоида.", "Pendrin on the apical membrane moves iodide into the colloid."),
        L("Тиреоидната пероксидаза (TPO) окислява йодида с H₂O₂ от DUOX2 и го свързва с тирозиновите остатъци на тиреоглобулина: моно- и дийодтирозин (органификация).", "Thyroid peroxidase (TPO) oxidises iodide with H₂O₂ from DUOX2 and attaches it to the tyrosine residues of thyroglobulin: mono- and diiodotyrosine (organification)."),
        L("Спрягане, също от TPO: два дийодтирозина дават T₄, моно- плюс дийодтирозин дават T₃.", "Coupling, also by TPO: two diiodotyrosines give T₄; mono- plus diiodotyrosine give T₃."),
        L("Клетката поглъща колоид чрез ендоцитоза, лизозомите разграждат тиреоглобулина и T₄ и T₃ излизат в кръвта. Йодът от свободните йодтирозини се откъсва и се използва отново.", "The cell takes up colloid by endocytosis, lysosomes digest thyroglobulin and T₄ and T₃ leave into the blood. Iodine from the free iodotyrosines is removed and reused.")]) +
        "<p>" + L("В колоида има запас за 2–3 месеца, затова при спиране на синтеза симптомите идват бавно.", "The colloid holds a 2–3-month store, so when synthesis stops the symptoms come slowly.") + "</p>" },
      { h: L("Механизъм: активиране и действие", "Mechanism: activation and action"), html: li([
        L("Дейодиназите D1 (черен дроб, бъбрек) и D2 (мозък, хипофиза, кафява мастна тъкан, мускул) махат йод от външния пръстен: T₄ → активния T₃. D3 маха йод от вътрешния пръстен и дава неактивния обратен T₃ (rT₃).", "Deiodinases D1 (liver, kidney) and D2 (brain, pituitary, brown fat, muscle) remove iodine from the outer ring: T₄ → active T₃. D3 removes iodine from the inner ring and gives inactive reverse T₃ (rT₃)."),
        L("T₃ се свързва с ядрения тиреоиден рецептор, който заедно с ретиноидния X-рецептор стои върху ДНК и включва транскрипцията на стотици гени. Ефектът на T₄ започва след 2–3 дни и достига максимум за 10–12 дни.", "T₃ binds the nuclear thyroid receptor, which sits on DNA together with the retinoid X receptor and switches on the transcription of hundreds of genes. The effect of T₄ starts after 2–3 days and peaks in 10–12 days."),
        L("Обмяна: повече митохондрии и Na⁺/K⁺-ATP-аза, повече топлина. При излишък основната обмяна расте с 60–100 %, при липса пада с 40–50 %.", "Metabolism: more mitochondria and Na⁺/K⁺-ATPase, more heat. With excess the basal metabolic rate rises by 60–100 %; with deficiency it falls by 40–50 %."),
        L("Сърце: по-висока честота и контрактилитет, по-голям ударен обем, периферна вазодилатация.", "Heart: higher rate and contractility, larger stroke volume, peripheral vasodilation."),
        L("Мозък и растеж: при плода и малкото дете хормонът е задължителен за развитието на мозъка; без него — кретинизъм. Нужен е и за действието на растежния хормон и за съзряването на костите.", "Brain and growth: in the fetus and young child the hormone is essential for brain development; without it — cretinism. It is also needed for growth hormone action and bone maturation.")]) },
      Object.assign({ h: L("Регулация: обратната връзка", "Regulation: the feedback loop"), html: li([
        L("TRH от паравентрикуларното ядро стига по порталните съдове до тиреотрофите в предния дял и засилва синтеза и отделянето на TSH.", "TRH from the paraventricular nucleus reaches the thyrotrophs of the anterior pituitary through the portal vessels and increases TSH synthesis and release."),
        L("TSH се свързва с рецептор на фоликулната клетка (Gs → cAMP) и ускорява всички стъпки: NIS, TPO, поемането на колоид. При дълго действие клетките растат и се делят, жлезата се увеличава.", "TSH binds a receptor on the follicular cell (Gs → cAMP) and speeds up every step: NIS, TPO, colloid uptake. With long action the cells grow and divide and the gland enlarges."),
        L("Отрицателна обратна връзка: T₄ влиза в тиреотрофите, D2 го превръща в T₃ и той потиска TSH; потиска се и TRH. Затова TSH следи главно T₄ в кръвта.", "Negative feedback: T₄ enters the thyrotrophs, D2 converts it to T₃ and this suppresses TSH; TRH is suppressed as well. This is why TSH tracks mainly blood T₄."),
        L("Връзката е лог-линейна: двукратна промяна на fT₄ променя TSH около 100 пъти. Затова TSH излиза от нормата по-рано от fT₄.", "The relationship is log-linear: a twofold change in fT₄ changes TSH about 100-fold. This is why TSH leaves the normal range earlier than fT₄."),
        L("Йод: при недостиг жлезата прави повече T₃ спрямо T₄, а TSH расте и я увеличава. Голям излишък на йод временно спира органификацията (ефект на Wolff–Chaikoff); след няколко дни жлезата намалява NIS и се възстановява.", "Iodine: with deficiency the gland makes more T₃ relative to T₄, and TSH rises and enlarges it. A large iodine excess briefly blocks organification (Wolff–Chaikoff effect); after a few days the gland lowers NIS and recovers."),
        L("Студът засилва TRH; стресът, глюкокортикоидите, соматостатинът и допаминът потискат TSH.", "Cold increases TRH; stress, glucocorticoids, somatostatin and dopamine suppress TSH.")]) }, figOf("Отрицателната обратна връзка")),
      Object.assign({ h: L("Клиника", "Clinical"), html: li([
        L("Хашимото (автоимунен тиреоидит): антитела срещу TPO и тиреоглобулин, лимфоцитите разрушават тъканта. fT₄ ↓, TSH ↑ — първичен хипотиреоидизъм. В началото TSH е повишен при нормален fT₄ (субклинична форма). Умора, зиморничавост, наддаване, брадикардия, запек, суха кожа, оток (микседем).", "Hashimoto's (autoimmune thyroiditis): antibodies against TPO and thyroglobulin, lymphocytes destroy the tissue. fT₄ ↓, TSH ↑ — primary hypothyroidism. Early on TSH is raised with normal fT₄ (subclinical form). Fatigue, cold intolerance, weight gain, bradycardia, constipation, dry skin, oedema (myxoedema)."),
        L("Базедова болест: антитела (TRAb) стимулират рецептора за TSH. fT₄ и fT₃ ↑, TSH почти 0, жлезата е 2–3 пъти по-голяма. Тахикардия, отслабване, тремор, непоносимост към топлина; очна болест (екзофталм). Лечение: тиреостатик (тиамазол блокира TPO), радиоактивен йод или операция; β-блокер за симптомите.", "Graves' disease: antibodies (TRAb) stimulate the TSH receptor. fT₄ and fT₃ ↑, TSH near 0, the gland is 2–3 times larger. Tachycardia, weight loss, tremor, heat intolerance; eye disease (exophthalmos). Treatment: an antithyroid drug (thiamazole blocks TPO), radioactive iodine or surgery; a β-blocker for the symptoms."),
        L("Йоден недостиг: синтезът спада, TSH расте и жлезата се увеличава — ендемична гуша. При тежък недостиг по време на бременността детето може да се роди с кретинизъм. Профилактика: йодирана сол.", "Iodine deficiency: synthesis falls, TSH rises and the gland enlarges — endemic goitre. With severe deficiency during pregnancy the child may be born with cretinism. Prevention: iodised salt."),
        L("Вторичен (централен) хипотиреоидизъм: при болест на хипофизата (аденом, операция, синдром на Шийън) TSH е нисък или „нормален“, а fT₄ е нисък. Затова при болест на хипофизата се мери fT₄, а не само TSH. Третичен — при липса на TRH.", "Secondary (central) hypothyroidism: in pituitary disease (adenoma, surgery, Sheehan syndrome) TSH is low or ‘normal’ while fT₄ is low. So in pituitary disease fT₄ is measured, not TSH alone. Tertiary — when TRH is missing."),
        L("Левотироксин е синтетичен T₄. Пълната доза е ≈ 1,6 µg/kg/ден, приема се на гладно, усвоява се 70–80 %. TSH се проверява след 6–8 седмици; целта е TSH в нормата. При централна форма дозата се води по fT₄. Свръхдоза дава тиреотоксикоза с потиснат TSH.", "Levothyroxine is synthetic T₄. The full dose is ≈ 1.6 µg/kg/day, taken fasting, with 70–80 % absorbed. TSH is checked after 6–8 weeks; the target is TSH in the normal range. In central disease the dose is guided by fT₄. Overdose causes thyrotoxicosis with suppressed TSH."),
        L("Правило: TSH и fT₄ в противоположни посоки = болна е жлезата (първично); в една посока = причината е в хипофизата или хипоталамуса (вторично).", "Rule: TSH and fT₄ moving in opposite directions = the gland is diseased (primary); in the same direction = the cause is in the pituitary or hypothalamus (secondary).")]) }, figOf("Къде е проблемът: първично или вторично"))
    ].concat(KEEP.map(oldSec).filter(Boolean)),
    key: [
      L("TRH → TSH → T₄/T₃; T₄ (през T₃ от D2 в хипофизата) потиска TSH и TRH.", "TRH → TSH → T₄/T₃; T₄ (via T₃ made by D2 in the pituitary) suppresses TSH and TRH."),
      L("Синтез: NIS → пендрин → TPO + H₂O₂ → йодиране на тиреоглобулина → спрягане → протеолиза.", "Synthesis: NIS → pendrin → TPO + H₂O₂ → iodination of thyroglobulin → coupling → proteolysis."),
      L("Жлезата отделя главно T₄ (полуживот ≈ 7 дни); около 80 % от активния T₃ се прави в тъканите.", "The gland releases mainly T₄ (half-life ≈ 7 days); about 80 % of active T₃ is made in the tissues."),
      L("Двукратна промяна на fT₄ ≈ стократна промяна на TSH — TSH е най-чувствителният тест.", "A twofold change in fT₄ ≈ a hundredfold change in TSH — TSH is the most sensitive test."),
      L("Хашимото: TSH ↑, fT₄ ↓. Базедова: TSH ↓, fT₄ ↑. Хипофизна причина: и двата ниски.", "Hashimoto's: TSH ↑, fT₄ ↓. Graves': TSH ↓, fT₄ ↑. Pituitary cause: both low.")]
  };
  zRegister(ID, { name: L("Оста хипоталамус – хипофиза – щитовидна жлеза", "Hypothalamic–pituitary–thyroid axis"), view, book, tests, exp: EXP, gl, en: EN });
})();
