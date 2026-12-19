/* ===== energy: Енергиен баланс и основна обмяна — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/energy/spec.json. Източници: Guyton & Hall гл. 72, 73, 77; Mifflin–St Jeor 1990; FAO/WHO PAL; Rolfe & Brown 1997.
   Модел: ОО (Mifflin–St Jeor × тиреоиден фактор × изтичане на H⁺), движение (PAL), ТЕХ 10 %, баланс → тегло (7700 kcal/kg, 1 s = 1 седмица),
   RQ и eq (kcal/L O₂) от горивния микс, V̇O₂, оборот на ATP (P/O) и ефективност на окислителното фосфорилиране. */
(function () {
  "use strict";
  const ID = "energy";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs energy) ----------
  const M = {
    params0: () => ({ sex: 1, W0: 70, H: 175, age: 25, intake: 2600, pal: 1.4, thy: 1.0, leak: 0.2, carb: 40 }),
    init: p => ({ W: p.W0 }),
    derived(s, p) {
      const W = s.W, c = p.carb / 100, L0 = 0.2, uf = (1 - L0) / (1 - p.leak);
      const bmr0 = (10 * W + 6.25 * p.H - 5 * p.age + (p.sex ? 5 : -161)), bmr = bmr0 * p.thy * uf, aee = bmr * (p.pal - 1), tef = 0.10 * p.intake * uf, tee = bmr + aee + tef, bal = p.intake - tee;
      const rq = 0.70 + 0.30 * c, eq = 4.686 + (rq - 0.707) / 0.293 * 0.361, o2L = tee / eq, vo2 = o2L / 1.44, o2mol = o2L / 22.4, apo = 4.6 + 0.73 * c, atp = o2mol * apo * (1 - p.leak);
      return { vo2b: bmr / eq / 1.44, po_max: apo / 2, bmr, aee, tef, tee, bal, dW: 7 * bal / 7700, rq, eq, vo2, vco2: vo2 * rq, bmi: W / Math.pow(p.H / 100, 2), o2mol, po: apo / 2 * (1 - p.leak), atp_mol: atp, atp_kg: atp * 0.507, eff: 100 * atp * 12 / tee, heat: 100 - 100 * atp * 12 / tee, pw: tee * 0.04843 };
    },
    step(s, p, dt) { const d = this.derived(s, p); return { W: Math.max(30, s.W + d.dW * dt) }; }
  };
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = () => { const z = window.ZCc || {}; return { red: z.red || "#e03131", blue: z.blue || "#1c7ed6", lblue: "#4dabf7", vio: z.vio || "#7950f2", grape: "#9c36b5", orange: "#e8590c", orange2: "#f76707", coral: "#ff8a65", grey: "#868e96" }; };

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Равновесие", "Energy balance"), set: {}, info: L("Прием ≈ разход: теглото е стабилно. Разходът е ОО + движение + термичен ефект на храната (ТЕХ).", "Intake ≈ expenditure: weight is stable. Expenditure = BMR + activity + thermic effect of food (TEF).") },
    over: { n: L("Преяждане", "Overeating"), set: { intake: 3100 }, info: L("+500 kcal/ден. Теглото расте, но все по-бавно: по-тежкото тяло харчи повече.", "+500 kcal/day. Weight rises, ever more slowly: a heavier body spends more.") },
    diet: { n: L("Хипокалорийна диета", "Low-calorie diet"), set: { intake: 2000 }, info: L("Дефицит ≈500 kcal/ден; ОО пада заедно с теглото и отслабването се забавя.", "Deficit ≈500 kcal/day; BMR falls with weight and weight loss slows.") },
    hyper: { n: L("Хипертиреоидизъм", "Hyperthyroidism"), set: { thy: 1.5, intake: 3200 }, info: L("ОО +50 %: при висок прием теглото пак е на ръба; при нормален — пада.", "BMR +50 %: even with a high intake, weight is on the edge; with a normal one it falls.") },
    cold: { n: L("Студ: кафява мазнина", "Cold: brown fat"), set: { leak: 0.26 }, info: L("UCP1 пропуска H⁺ покрай ATP-синтазата: същият ATP струва повече O₂ и гориво, а топлината расте.", "UCP1 lets H⁺ bypass ATP synthase: the same ATP costs more O₂ and fuel, and heat rises.") }
  };
  const full = p => {
    const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {});
    ["intake", "pal", "thy", "leak", "carb"].forEach(k => { if (p[k] != null) o[k] = p[k]; });
    return o;
  };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "intake", label: L("Прием на енергия", "Energy intake"), min: 1200, max: 4500, step: 50, value: 2600, unit: L("kcal/ден", "kcal/day"), hint: L("G&H гл. 72", "G&H ch. 72") },
    { k: "pal", label: L("Активност (PAL)", "Activity (PAL)"), min: 1.2, max: 2.2, step: 0.05, value: 1.4, d: 2, unit: L("× ОО", "× BMR"), hint: L("FAO/WHO PAL 1,4–2,4", "FAO/WHO PAL 1.4–2.4") },
    { k: "thy", label: L("Тиреоиден фактор", "Thyroid factor"), min: 0.5, max: 2, step: 0.05, value: 1, d: 2, unit: L("× нормата", "× normal"), hint: L("липса → ОО −40…50 %", "deficiency → BMR −40…50 %") },
    { k: "leak", label: L("Изтичане на H⁺ (UCP)", "H⁺ leak (UCP)"), min: 0.1, max: 0.5, step: 0.01, value: 0.2, d: 2, unit: L("дял", "fraction"), hint: L("разпрягане на окислението от ATP", "uncoupling oxidation from ATP") },
    { k: "carb", label: L("Въглехидрати в горивото", "Carbohydrate in fuel mix"), min: 0, max: 100, step: 5, value: 40, unit: "%", hint: L("RQ 0,70 (мазнини) – 1,00 (въглехидрати)", "RQ 0.70 (fat) – 1.00 (carbohydrate)") }
  ];
  const TX = {
    bars: L("Енергиен прием и разход, kcal/ден", "Energy intake and expenditure, kcal/day"), intake: L("Прием", "Intake"), bmr: L("Основна обмяна", "Basal metabolism"), aee: L("Движение", "Activity"),
    tef: L("ТЕХ", "TEF"), tee: L("Общ разход", "Total expenditure"), bal: L("Баланс", "Balance"),
    where: L("Къде отива енергията", "Where the energy goes"), atp: L("ATP (работа)", "ATP (work)"), heat: L("Топлина", "Heat"),
    turn: L("Оборот на ATP", "ATP turnover"), vo2: L("V̇O₂", "V̇O₂"), rq: L("RQ", "RQ"), po: L("P/O", "P/O"), pw: L("Топлинна мощност", "Heat power"),
    kgd: L("kg ATP/ден", "kg ATP/day"), wk: L("седмици", "weeks"), wt: L("тегло, kg", "weight, kg"), start: L("начално", "initial"), balu: L("баланс, kcal/ден", "balance, kcal/day"), nowl: L("сега", "now")
  };
  function draw(g, p, R, t) {
    const P = S.p, d = M.derived(S.s, P), c = C();
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    // --- ляво: прием срещу разход ---
    const BX = 20, BW = 215, vmax = Math.max(3000, d.tee * 1.1, P.intake * 1.05);
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(T_(TX.bars), BX, 20);
    const rows = [[TX.intake, P.intake, c.coral], [TX.bmr, d.bmr, c.vio], [TX.aee, d.aee, c.blue], [TX.tef, d.tef, c.orange2], [TX.tee, d.tee, c.red]];
    rows.forEach((r, i) => {
      const y = 42 + i * 38 + (i === 4 ? 6 : 0);
      g.font = "12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.75)"; g.fillText(T_(r[0]), BX, y);
      g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(BX, y + 5, BW, 13);
      g.fillStyle = r[2]; g.fillRect(BX, y + 5, Math.max(1, Math.min(1, r[1] / vmax) * BW), 13);
      g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.9)"; g.fillText(f(r[1], 0), BX + BW + 8, y + 16);
    });
    const by = 42 + 4 * 38 + 6 + 38;
    g.font = "600 13px Commissioner, sans-serif"; g.fillStyle = Math.abs(d.bal) < 60 ? "rgba(255,255,255,.85)" : d.bal > 0 ? c.coral : c.lblue;
    g.fillText(T_(TX.bal) + " " + (d.bal > 0 ? "+" : "") + f(d.bal, 0) + " " + T_(L("kcal/ден", "kcal/day")), BX, by);
    // --- дясно: ATP срещу топлина ---
    const X = 350, W = 270;
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(T_(TX.where), X, 20);
    const wa = W * d.eff / 100; g.fillStyle = c.blue; g.fillRect(X, 34, wa, 26); g.fillStyle = c.orange; g.fillRect(X + wa, 34, W - wa, 26);
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = "#fff"; if (wa > 70) g.fillText(f(d.eff, 0) + " %", X + 8, 52); if (W - wa > 70) g.fillText(f(d.heat, 0) + " %", X + wa + 8, 52);
    g.font = "11px Commissioner, sans-serif"; g.fillStyle = c.lblue; g.fillText(T_(TX.atp) + " " + f(d.eff, 0) + " %", X, 76); g.fillStyle = c.coral; g.textAlign = "right"; g.fillText(T_(TX.heat) + " " + f(d.heat, 0) + " %", X + W, 76); g.textAlign = "left";
    const kv = [[TX.turn, f(d.atp_kg, 1) + " " + T_(TX.kgd)], [TX.vo2, f(d.vo2, 0) + " mL/min"], [TX.rq, f(d.rq, 2)], [TX.po, f(d.po, 2)], [TX.pw, f(d.pw, 0) + " W"]];
    kv.forEach((r, i) => { const y = 112 + i * 30;
      g.font = "12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.6)"; g.fillText(T_(r[0]), X, y);
      g.font = "600 15px Commissioner, sans-serif"; g.fillStyle = i === 0 ? c.lblue : "rgba(255,255,255,.92)"; g.fillText(r[1], X + 120, y); });
    g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(X, 96, W, 1);
  }
  function stats() {
    const P = S.p, d = M.derived(S.s, P);
    const a = [[L("Основна обмяна", "Basal metabolic rate"), f(d.bmr, 0) + " " + T_(L("kcal/ден", "kcal/day"))], [L("Общ разход", "Total expenditure"), f(d.tee, 0) + " " + T_(L("kcal/ден", "kcal/day"))],
      [L("Баланс", "Balance"), (d.bal > 0 ? "+" : "") + f(d.bal, 0) + " " + T_(L("kcal/ден", "kcal/day"))], [L("Тегло", "Weight"), f(S.s.W, 1) + " kg"], [L("ИТМ", "BMI"), f(d.bmi, 1) + " kg/m²"],
      [L("V̇O₂", "V̇O₂"), f(d.vo2, 0) + " mL/min"], [L("Дихателен коефициент", "Respiratory quotient"), f(d.rq, 2)], [L("Оборот на ATP", "ATP turnover"), f(d.atp_kg, 1) + " " + T_(L("kg/ден", "kg/day"))],
      [L("Енергия в ATP", "Energy captured in ATP"), f(d.eff, 0) + " %"], [L("Топлинна мощност", "Heat power"), f(d.pw, 0) + " W"]];
    return a.map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, d = M.derived(S.s, P);
    if (P.thy >= 1.3) return T_(L("Повишени тиреоидни хормони: ОО расте, повече енергия отива в топлина и теглото трудно се задържа.", "Raised thyroid hormones: BMR rises, more energy becomes heat and weight is hard to keep."));
    if (P.thy <= 0.7) return T_(L("Намалени тиреоидни хормони: ОО пада, при същия прием теглото се качва, човекът зиморничи.", "Reduced thyroid hormones: BMR falls, the same intake adds weight and the person feels cold."));
    if (P.leak >= 0.3) return T_(L("Повече H⁺ изтичат през UCP: окислението се разпряга от ATP — за същия ATP трябват повече O₂ и гориво, а топлината расте.", "More H⁺ leaks through UCP: oxidation is uncoupled from ATP — the same ATP needs more O₂ and fuel, and heat rises."));
    if (d.bmi >= 30) return T_(L("ИТМ ≥ 30 (затлъстяване): рискът от диабет, хипертония и сърдечно-съдова болест расте.", "BMI ≥ 30 (obesity): the risk of diabetes, hypertension and cardiovascular disease rises."));
    if (d.bal > 60) return T_(L("Положителен баланс: излишъкът се складира като мазнина (≈7700 kcal на kg). Растящото тяло харчи повече, затова ръстът се забавя.", "Positive balance: the surplus is stored as fat (≈7700 kcal per kg). A heavier body spends more, so the gain slows."));
    if (d.bal < -60) return T_(L("Отрицателен баланс: запасите се харчат. С теглото пада и ОО, затова отслабването се забавя.", "Negative balance: stores are burnt. BMR falls with weight, so the loss slows."));
    return T_(L("Енергийно равновесие: прием ≈ разход, теглото е стабилно. Около 40 % от енергията на горивото се улавя в ATP, останалото е топлина.", "Energy balance: intake ≈ expenditure, weight is stable. About 40 % of fuel energy is captured in ATP; the rest is heat."));
  }
  const plots = [
    { f: (p, R, h) => { const W0 = S.p.W0, ys = h.map(a => a[1]), lo = Math.floor((Math.min(W0, ...ys) - 3) / 5) * 5, hi = Math.ceil((Math.max(W0, ...ys) + 3) / 5) * 5, T = Math.max(26, Math.ceil((h.length ? h[h.length - 1][0] : 0) / 13) * 13);
      return { xmin: 0, xmax: T, ymin: lo, ymax: hi, xlabel: T_(TX.wk), ylabel: T_(TX.wt), series: [{ x: h.map(a => a[0]), y: ys, color: C().red, width: 2.4 }], hlines: [{ y: W0, color: C().grey, label: T_(TX.start) }] }; } },
    { f: (p, R, h) => { const ys = h.map(a => a[2]), m = Math.max(500, ...ys.map(Math.abs)), T = Math.max(26, Math.ceil((h.length ? h[h.length - 1][0] : 0) / 13) * 13);
      return { xmin: 0, xmax: T, ymin: -m, ymax: m, xlabel: T_(TX.wk), ylabel: T_(TX.balu), series: [{ x: h.map(a => a[0]), y: ys, color: C().blue, width: 2.4 }], hlines: [{ y: 0, color: C().grey, label: "0" }] }; } }
  ];
  /*GEN:BEGIN*/
const tests=[
 {q:L("Колко е приблизително основната обмяна на здрав 70-килограмов млад мъж?","Roughly what is the basal metabolic rate of a healthy 70-kg young man?"),
  opts:[L("≈3500 kcal/ден","≈3500 kcal/day"),L("≈5000 kcal/ден","≈5000 kcal/day"),L("≈1650 kcal/ден","≈1650 kcal/day"),L("≈700 kcal/ден","≈700 kcal/day")],a:2,lvl:"R",stg:1,
  why:[L("Това е разход при тежък труд, не в покой.","That is expenditure with heavy work, not at rest."),
   L("Надхвърля дори разхода на маратонец за ден.","More than a marathon runner spends in a day."),
   L("Вярно: ≈65–70 kcal/h.","Correct: ≈65–70 kcal/h."),
   L("Твърде малко: под половината от нормата.","Too low: less than half the norm.")],
  expl:L("G&H: ≈65–70 kcal/h, т.е. 50–70 % от дневния разход при заседнал живот.","G&H: ≈65–70 kcal/h, i.e. 50–70 % of daily expenditure in a sedentary person.")},
 {q:L("Колко е дихателният коефициент, ако се окисляват само мазнини?","What is the respiratory quotient when only fat is oxidised?"),
  opts:[L("0,7","0.7"),L("1,0","1.0"),L("0,82","0.82"),L("1,3","1.3")],a:0,lvl:"R",stg:2,
  why:[L("Вярно: мазнините са бедни на кислород.","Correct: fat is poor in oxygen."),
   L("Това е за въглехидрати.","That is for carbohydrate."),
   L("Това е за смесена храна.","That is for a mixed diet."),
   L("RQ > 1 означава липогенеза, не окисление на мазнини.","RQ > 1 means lipogenesis, not fat oxidation.")],
  expl:L("RQ = V̇CO₂/V̇O₂; мазнините искат повече O₂ за същия CO₂.","RQ = V̇CO₂/V̇O₂; fat needs more O₂ for the same CO₂.")},
 {q:L("Кой е крайният акцептор на електроните в дихателната верига?","What is the final electron acceptor of the respiratory chain?"),
  opts:[L("Цитохром c","Cytochrome c"),"O₂","ATP","NAD⁺"],a:1,lvl:"R",stg:4,
  why:[L("Подвижен преносител между III и IV.","A mobile carrier between III and IV."),
   L("Вярно: в комплекс IV O₂ + 4 e⁻ + 4 H⁺ → 2 H₂O.","Correct: in complex IV O₂ + 4 e⁻ + 4 H⁺ → 2 H₂O."),
   L("ATP е продукт, не приема електрони.","ATP is a product, it accepts no electrons."),
   L("NAD⁺ е в началото: NADH отдава електроните.","NAD⁺ is at the start: NADH donates the electrons.")],
  expl:L("Над 90 % от вдишания O₂ се използва в комплекс IV.","Over 90 % of inhaled O₂ is used at complex IV.")},
 {q:L("Защо цианидът спира синтеза на ATP в митохондриите?","Why does cyanide stop ATP synthesis in mitochondria?"),
  opts:[L("Блокира директно ротора на ATP-синтазата","It directly blocks the ATP synthase rotor"),L("Пренася H⁺ през мембраната като UCP1","It carries H⁺ across the membrane like UCP1"),L("Спира гликолизата в цитозола","It stops glycolysis in the cytosol"),L("Блокира комплекс IV, веригата спира и H⁺ градиентът изчезва","It blocks complex IV, the chain stops and the H⁺ gradient is lost")],a:3,lvl:"U",stg:4,
  why:[L("Така действа олигомицин, не цианид.","That is oligomycin, not cyanide."),
   L("Това е разпрягане (DNP), не цианид.","That is uncoupling (DNP), not cyanide."),
   L("Гликолизата продължава — дори се ускорява (лактат).","Glycolysis continues — it even speeds up (lactate)."),
   L("Вярно: без поток e⁻ няма изпомпване на H⁺.","Correct: no electron flow, no H⁺ pumping.")],
  expl:L("Цитохромоксидазата е мишената; клетките не могат да ползват O₂ въпреки нормалното му налягане.","Cytochrome oxidase is the target; cells cannot use O₂ despite a normal O₂ tension.")},
 {q:L("Какво определя главно скоростта на окислителното фосфорилиране в покой?","What mainly sets the rate of oxidative phosphorylation at rest?"),
  opts:[L("Нивото на кръвната глюкоза","Blood glucose level"),L("Парциалното налягане на O₂ при нормоксия","O₂ partial pressure in normoxia"),L("Наличието на ADP (колко ATP се харчи)","ADP availability (how much ATP is used)"),L("Броят на комплексите I","The number of complex I molecules")],a:2,lvl:"U",stg:5,
  why:[L("Гориво има достатъчно и от мазнини.","Fuel is ample, fat included."),
   L("При нормоксия O₂ в митохондриите е в излишък.","In normoxia mitochondrial O₂ is in excess."),
   L("Вярно: дихателен контрол.","Correct: respiratory control."),
   L("Броят е постоянен минути наред, скоростта — не.","The number is constant over minutes, the rate is not.")],
  expl:L("Когато ATP се харчи, ADP расте, синтазата ускорява, градиентът пада и веригата ускорява.","When ATP is used, ADP rises, the synthase speeds up, the gradient falls and the chain speeds up.")},
 {q:L("Защо реално от глюкоза се получават ≈30–32 ATP, а не 38?","Why does glucose really yield ≈30–32 ATP, not 38?"),
  opts:[L("Част от H⁺ изтичат, а вносът на ADP и фосфат също струва H⁺","Some H⁺ leak, and importing ADP and phosphate also costs H⁺"),L("Гликолизата не дава ATP","Glycolysis yields no ATP"),L("ATP се разгражда още в матрикса","ATP is broken down in the matrix"),L("Кислородът не стига за всички NADH","There is not enough O₂ for all NADH")],a:0,lvl:"U",stg:5,
  why:[L("Вярно: P/O ≈2,5, а не 3.","Correct: P/O ≈2.5, not 3."),
   L("Гликолизата дава нето 2 ATP.","Glycolysis yields a net 2 ATP."),
   L("ATP се изнася към цитозола, където се ползва.","ATP is exported to the cytosol, where it is used."),
   L("При нормоксия O₂ стига.","In normoxia O₂ suffices.")],
  expl:L("Guyton дава 38 като теоретичен максимум; съвременните мерения дават 30–32.","Guyton gives 38 as the theoretical maximum; modern measurements give 30–32.")},
 {q:L("Човек приема постоянно с 500 kcal/ден повече. Как се мени теглото за години?","A person constantly eats 500 kcal/day more. How does weight change over years?"),
  opts:[L("Расте все по-бавно и спира при ново равновесие","It rises ever more slowly and stops at a new equilibrium"),L("Първо расте, после пада под изходното","It rises, then falls below baseline"),L("Расте с еднаква скорост безкрай","It rises at a constant rate forever"),L("Не се мени","It does not change")],a:0,lvl:"U",stg:7,
  why:[L("Вярно: по-тежкото тяло харчи повече.","Correct: a heavier body spends more."),
   L("Няма причина за спад при излишък.","Nothing makes it fall with a surplus."),
   L("Разходът расте с теглото и настига приема.","Expenditure rises with weight and catches up."),
   L("Излишъкът се складира.","The surplus is stored.")],
  expl:L("Всеки kg добавя ≈10 kcal/ден ОО и разход за движение.","Each kg adds ≈10 kcal/day of BMR plus activity cost.")},
 {q:L("V̇O₂ в покой е 250 mL/min при смесена храна (4,825 kcal/L). Колко е разходът за ден?","Resting V̇O₂ is 250 mL/min on a mixed diet (4.825 kcal/L). What is daily expenditure?"),
  opts:["≈2900 kcal","≈360 kcal","≈7200 kcal","≈1740 kcal"],a:3,lvl:"A",stg:1,
  why:[L("Твърде много за покой.","Too much for rest."),
   L("Това са литрите O₂, не килокалориите.","These are litres of O₂, not kcal."),
   L("Сбъркан множител.","Wrong multiplier."),
   L("Вярно: 0,25 × 1440 = 360 L × 4,825.","Correct: 0.25 × 1440 = 360 L × 4.825.")],
  expl:L("Косвена калориметрия: разход = V̇O₂ × калориен еквивалент.","Indirect calorimetry: expenditure = V̇O₂ × caloric equivalent.")},
 {q:L("Жена на 34 г. отслабва 6 kg за 2 месеца при засилен апетит, с тахикардия и непоносимост към топлина. Какъв е механизмът?","A 34-year-old woman loses 6 kg in 2 months despite increased appetite, with tachycardia and heat intolerance. What is the mechanism?"),
  opts:[L("Намален прием на храна","Reduced food intake"),L("Повишена основна обмяна от тиреоидни хормони","Increased BMR from thyroid hormones"),L("Засилено складиране на гликоген","Increased glycogen storage"),L("Намалено изтичане на H⁺ в митохондриите","Reduced mitochondrial H⁺ leak")],a:1,lvl:"A",stg:6,
  why:[L("Апетитът е засилен.","Appetite is increased."),
   L("Вярно: хипертиреоидизъм, ОО до +60–100 %.","Correct: hyperthyroidism, BMR up to +60–100 %."),
   L("Това не обяснява загубата.","This does not explain the loss."),
   L("Тиреоидните хормони го увеличават.","Thyroid hormones increase it.")],
  expl:L("Повече митохондрии, по-висока Na⁺/K⁺-ATP-аза и изтичане — повече O₂ и топлина.","More mitochondria, higher Na⁺/K⁺-ATPase activity and leak — more O₂ and heat.")},
 {q:L("Студент приема хапчета „за отслабване“ с 2,4-динитрофенол. Има температура 40 °C и тахипнея. Защо?","A student takes 2,4-dinitrophenol 'slimming' pills. He has a 40 °C fever and tachypnoea. Why?"),
  opts:[L("Пренася H⁺ през вътрешната мембрана покрай ATP-синтазата","It carries H⁺ across the inner membrane bypassing ATP synthase"),L("Блокира комплекс IV","It blocks complex IV"),L("Потиска UCP1","It inhibits UCP1"),L("Повишава P/O","It raises the P/O ratio")],a:0,lvl:"A",stg:6,
  why:[L("Вярно: химичен разпрягач — O₂ ↑, ATP ↓, топлина ↑.","Correct: a chemical uncoupler — O₂ ↑, ATP ↓, heat ↑."),
   L("Тогава O₂ консумацията би паднала.","Then O₂ consumption would fall."),
   L("DNP действа като UCP1, не я потиска.","DNP acts like UCP1, it does not inhibit it."),
   L("P/O пада, не расте.","P/O falls, it does not rise.")],
  expl:L("Веригата работи на максимум, но енергията се губи като топлина — опасна хипертермия.","The chain runs at maximum but the energy is lost as heat — dangerous hyperthermia.")},
 {q:L("Дефицит от 550 kcal/ден. Колко е загубата на тегло през първата седмица (≈7700 kcal/kg)?","A deficit of 550 kcal/day. How much weight is lost in the first week (≈7700 kcal/kg)?"),
  opts:[L("≈0,05 kg","≈0.05 kg"),L("≈0,5 kg","≈0.5 kg"),L("≈3,9 kg","≈3.9 kg"),L("≈1,5 kg","≈1.5 kg")],a:1,lvl:"A",stg:7,
  why:[L("Това е за ден, не за седмица.","That is per day, not per week."),
   L("Вярно: 550 × 7/7700.","Correct: 550 × 7/7700."),
   L("Сбъркано деление.","Wrong division."),
   L("Изисква дефицит ≈1650 kcal/ден.","Needs a deficit of ≈1650 kcal/day.")],
  expl:L("После загубата се забавя, защото с теглото пада и разходът.","Then loss slows, because expenditure falls with weight.")},
 {q:L("Новородено в хладна стая не трепери, но поддържа температурата си. Кой механизъм работи?","A newborn in a cool room does not shiver but keeps its temperature. Which mechanism works?"),
  opts:[L("Засилено изпотяване","Increased sweating"),L("Треперене на скелетните мускули","Skeletal muscle shivering"),L("Несъкратителна термогенеза в кафявата мастна тъкан чрез UCP1","Non-shivering thermogenesis in brown fat via UCP1"),L("Кожна вазодилатация","Skin vasodilation")],a:2,lvl:"A",stg:6,
  why:[L("Изпотяването отдава топлина.","Sweating loses heat."),
   L("Новороденото не трепери ефективно.","Newborns do not shiver effectively."),
   L("Вярно: β₃ → липолиза → UCP1.","Correct: β₃ → lipolysis → UCP1."),
   L("Вазодилатацията губи топлина.","Vasodilation loses heat.")],
  expl:L("Кафявата мазнина е между лопатките и около големите съдове на новороденото.","Brown fat lies between the scapulae and around the great vessels of the newborn.")},
];
const EXP=[
 {q:L("Пусни „Преяждане“ за година. Как расте теглото?","Run 'Overeating' for a year. How does weight rise?"),
  opts:[L("Равномерно","Linearly"),L("Все по-бавно","Ever more slowly"),L("Не расте","It does not")],a:1,set:{"pre": "over"},
  expl:L("Разходът расте с теглото и балансът намалява към нула.","Expenditure rises with weight and the balance shrinks towards zero.")},
 {q:L("„Студ: кафява мазнина“. Какво става с оборота на ATP и с V̇O₂?","'Cold: brown fat'. What happens to ATP turnover and V̇O₂?"),
  opts:[L("ATP същият, V̇O₂ и топлина ↑","ATP unchanged, V̇O₂ and heat ↑"),L("ATP ↑, V̇O₂ същото","ATP ↑, V̇O₂ unchanged"),L("И двете ↓","Both ↓")],a:0,set:{"pre": "cold"},
  expl:L("UCP1 разпряга: за същия ATP трябват повече O₂ и гориво.","UCP1 uncouples: the same ATP needs more O₂ and fuel.")},
 {q:L("Свали въглехидратите до 0 %. Какво става с RQ и V̇O₂?","Set carbohydrate to 0 %. What happens to RQ and V̇O₂?"),
  opts:[L("RQ 0,70, V̇O₂ леко ↑","RQ 0.70, V̇O₂ slightly ↑"),L("RQ 1,0, V̇O₂ ↓","RQ 1.0, V̇O₂ ↓"),L("Нищо","Nothing")],a:0,set:{"pre": "norm", "sl": {"carb": 0}},
  expl:L("Мазнините дават ≈4,7 kcal/L O₂ срещу 5,0 за глюкоза — за същия разход трябва повече O₂.","Fat yields ≈4.7 kcal/L O₂ vs 5.0 for glucose — the same expenditure needs more O₂.")},
 {q:L("„Хипертиреоидизъм“ при прием 3200 kcal. Какво става с теглото?","'Hyperthyroidism' with 3200 kcal intake. What happens to weight?"),
  opts:[L("Расте","It rises"),L("Пада въпреки повишения прием","It falls despite higher intake"),L("Не се мени","No change")],a:1,set:{"pre": "hyper"},
  expl:L("ОО +50 % надвишава засиления прием.","BMR +50 % outweighs the increased intake.")},
];
const gl=[
 {t:L("Основна обмяна","Basal metabolic rate"),re:"основн[а-я]* обмян[а-я]*",d:L("Разходът на енергия в покой, буден, на гладно и при комфортна температура; ≈65–70 kcal/h при 70 kg.","Energy expenditure at rest, awake, fasting and at comfortable temperature; ≈65–70 kcal/h at 70 kg.")},
 {t:L("Термичен ефект на храната","Thermic effect of food"),re:"термич[а-я]* ефект[а-я]*|ТЕХ",d:L("Разход за смилане, усвояване и складиране; ≈8–10 % от дневния разход, най-голям за белтъци.","Cost of digesting, absorbing and storing food; ≈8–10 % of daily expenditure, largest for protein.")},
 {t:L("Дихателен коефициент","Respiratory quotient"),re:"дихател[а-я]* коефициент[а-я]*|RQ",d:L("V̇CO₂/V̇O₂: 1,0 за въглехидрати, 0,7 за мазнини, ≈0,82 за смесена храна.","V̇CO₂/V̇O₂: 1.0 for carbohydrate, 0.7 for fat, ≈0.82 for a mixed diet.")},
 {t:L("Калориен еквивалент на O₂","Caloric equivalent of O₂"),re:"калори[а-я]* еквивалент[а-я]*|енергий[а-я]* еквивалент[а-я]*",d:L("Енергия на литър O₂: ≈4,825 kcal/L при смесена храна; основа на косвената калориметрия.","Energy per litre of O₂: ≈4.825 kcal/L on a mixed diet; the basis of indirect calorimetry.")},
 {t:L("Окислително фосфорилиране","Oxidative phosphorylation"),re:"окислителн[а-я]* фосфорилиран[а-я]*",d:L("Синтез на ATP в митохондриите, задвижван от H⁺ градиента, който създава дихателната верига.","ATP synthesis in mitochondria driven by the H⁺ gradient built by the respiratory chain.")},
 {t:L("ATP-синтаза","ATP synthase"),re:"ATP-синтаз[а-я]*",d:L("Ротационен ензим: потокът H⁺ върти ротора, главата F₁ свързва ADP с фосфат.","A rotary enzyme: H⁺ flow turns the rotor and the F₁ head joins ADP with phosphate.")},
 {t:L("Разпрягане (UCP1, термогенин)","Uncoupling (UCP1, thermogenin)"),re:"разпряга[а-я]*|разпрегн[а-я]*|термогенин[а-я]*|UCP1",d:L("Връщане на H⁺ покрай ATP-синтазата; енергията става топлина. UCP1 в кафявата мастна тъкан.","H⁺ return bypassing ATP synthase; the energy becomes heat. UCP1 in brown adipose tissue.")},
 {t:L("Кафява мастна тъкан","Brown adipose tissue"),re:"кафяв[а-я]* мастн[а-я]* тъкан[а-я]*|кафяв[а-я]* мазнин[а-я]*",d:L("Мастна тъкан с много митохондрии и UCP1; несъкратителна термогенеза, особено при новородени.","Fat tissue rich in mitochondria and UCP1; non-shivering thermogenesis, especially in newborns.")},
 {t:L("Енергиен баланс","Energy balance"),re:"енергиен баланс[а-я]*|енергийн[а-я]* баланс[а-я]*",d:L("Прием минус разход; положителният се складира (≈7700 kcal на kg тегло), отрицателният изчерпва запасите.","Intake minus expenditure; a surplus is stored (≈7700 kcal per kg), a deficit draws on reserves.")},
 {t:L("Индекс на телесната маса","Body mass index"),re:"индекс[а-я]* на телесната маса|ИТМ",d:L("W/H² (kg/m²): 18,5–25 нормално, 25–30 наднормено, ≥30 затлъстяване.","W/H² (kg/m²): 18.5–25 normal, 25–30 overweight, ≥30 obesity.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0;
    const c = C();
    const cfg = {
      key: ID, h2: L("Енергиен баланс и основна обмяна", "Energy balance and basal metabolism"),
      lead: L("Приемът и разходът на енергия определят теглото. Долу: прием срещу разход (ОО, движение, ТЕХ) и колко от енергията отива в ATP и колко в топлина. 1 s = 1 седмица.", "Energy intake and expenditure set body weight. Below: intake vs expenditure (BMR, activity, TEF) and how much energy goes into ATP versus heat. 1 s = 1 week."),
      ch: 300, cw: 640, speed: 1, dtmax: 0.1, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP, plots, recdt: 0.5,
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = M.step(S.s, S.p, dt); S.t += dt; },
      rec: (s, p, t) => [t, S.s.W, M.derived(S.s, S.p).bal],
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: `<span><i style="background:${c.coral}"></i>${T_(TX.intake)}</span><span><i style="background:${c.vio}"></i>${T_(TX.bmr)}</span><span><i style="background:${c.blue}"></i>${T_(TX.aee)} / ${T_(TX.atp)}</span><span><i style="background:${c.orange2}"></i>${T_(TX.tef)}</span><span><i style="background:${c.red}"></i>${T_(TX.tee)} / ${T_(L("тегло", "weight"))}</span><span><i style="background:${c.orange}"></i>${T_(TX.heat)}</span>`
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
  zRegister(ID, { name: L("Енергиен баланс и основна обмяна", "Energy balance and basal metabolism"), view, tests, exp: EXP, gl, en: EN });
})();
