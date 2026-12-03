/* ===== „Чети ЕКГ“: генерирани 12-канални ЕКГ за разчитане (таб „Тест“ на темата ЕКГ) =====
   Векторен модел: сърдечният вектор v(t) = [x наляво, y надолу, z назад] (mV) е сума от гаусови компоненти
   (P, QRS, T, U, ST-изместване); отвежданията се получават с обратната матрица на Dower (Edenbrandt & Pahlm 1988),
   крайниците по закона на Айнтховен (III = II − I, aVR = −(I+II)/2 …). QT по Fridericia (QT ∝ ∛RR).
   Всеки случай е детерминиран (seed), затова случай № N е един и същ при всяко отваряне.
   В Node файлът изнася генератора (за проверка), в браузъра добавя бутона „Чети ЕКГ“ над теста. */
(function () {
  "use strict";

  /* ---------- 1. Генератор (чист JS, без DOM) ---------- */
  const DOWER = { I: [0.632, -0.235, 0.059], II: [0.235, 1.066, -0.132], V1: [-0.515, 0.157, -0.917], V2: [0.044, 0.164, -1.387], V3: [0.882, 0.098, -1.277], V4: [1.213, 0.127, -0.601], V5: [1.125, 0.127, -0.086], V6: [0.831, 0.076, 0.23] };
  const LEADS = ["I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6"];
  const dot = (k, v) => DOWER[k][0] * v[0] + DOWER[k][1] * v[1] + DOWER[k][2] * v[2];
  function project(v, o) {
    const I = dot("I", v), II = dot("II", v);
    o.I = I; o.II = II; o.III = II - I; o.aVR = -(I + II) / 2; o.aVL = I - II / 2; o.aVF = II - I / 2;
    o.V1 = dot("V1", v); o.V2 = dot("V2", v); o.V3 = dot("V3", v); o.V4 = dot("V4", v); o.V5 = dot("V5", v); o.V6 = dot("V6", v);
    return o;
  }
  const g = (x, m, w) => { const z = (x - m) / w; return z * z > 30 ? 0 : Math.exp(-0.5 * z * z); };
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const sc = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // QRS морфологии: [време от началото на QRS (s), ширина (s), вектор (mV)], qd = продължителност на QRS (s), T = вектор на T
  const MORPH = {
    N: { c: [[0.012, 0.006, [-0.18, -0.05, -0.28]], [0.028, 0.009, [0.5, 0.62, -0.45]], [0.045, 0.011, [1.2, 0.8, 0.55]], [0.064, 0.01, [-0.2, -0.18, 0.62]], [0.08, 0.007, [-0.18, -0.1, 0.1]]], qd: 0.09, T: [0.4, 0.28, -0.15] },
    RBBB: { c: [[0.012, 0.006, [-0.18, -0.05, -0.28]], [0.028, 0.009, [0.5, 0.62, -0.45]], [0.045, 0.011, [1.2, 0.8, 0.55]], [0.064, 0.01, [-0.2, -0.18, 0.62]], [0.1, 0.016, [-0.62, -0.05, -0.8]]], qd: 0.13, T: [0.3, 0.28, 0.18] },
    LBBB: { c: [[0.018, 0.01, [0.22, 0.05, 0.25]], [0.05, 0.018, [0.85, 0.25, 0.75]], [0.085, 0.02, [1.15, 0.3, 1.0]], [0.118, 0.014, [0.55, -0.1, 0.55]]], qd: 0.15, T: [-0.32, -0.05, -0.42] },
    LVH: { c: [[0.012, 0.006, [-0.2, -0.05, -0.3]], [0.028, 0.009, [0.55, 0.62, -0.5]], [0.047, 0.012, [2.3, 0.95, 1.35]], [0.066, 0.01, [-0.15, -0.15, 0.9]], [0.082, 0.007, [-0.18, -0.1, 0.1]]], qd: 0.1, T: [-0.32, 0.05, -0.1], inj: [-0.07, 0, 0.06] },
    RVH: { c: [[0.012, 0.006, [-0.15, 0.05, -0.35]], [0.032, 0.011, [-0.35, 0.75, -0.75]], [0.052, 0.012, [-0.55, 0.9, -0.55]], [0.072, 0.01, [-0.3, 0.1, 0.3]]], qd: 0.095, T: [0.25, 0.25, 0.25] },
    WPW: { c: [[0.02, 0.02, [0.35, 0.28, -0.12]], [0.05, 0.009, [0.5, 0.62, -0.4]], [0.065, 0.011, [1.2, 0.8, 0.55]], [0.084, 0.01, [-0.2, -0.18, 0.62]], [0.1, 0.007, [-0.18, -0.1, 0.1]]], qd: 0.12, T: [0.2, 0.2, 0.0] },
    PVC: { c: [[0.02, 0.014, [-0.3, 0.2, -0.2]], [0.06, 0.022, [1.3, 0.9, 0.9]], [0.105, 0.02, [0.9, 0.4, 0.9]], [0.14, 0.014, [0.3, 0, 0.3]]], qd: 0.16, T: [-0.45, -0.3, -0.4] },
    VT: { c: [[0.02, 0.016, [-0.4, -0.6, -0.3]], [0.065, 0.024, [-1.2, -1.0, 0.6]], [0.11, 0.02, [-0.6, -0.3, 0.5]], [0.145, 0.014, [-0.2, 0, 0.1]]], qd: 0.16, T: [0.4, 0.35, -0.2] },
    ESC: { c: [[0.02, 0.014, [0.2, 0, 0.3]], [0.06, 0.022, [0.9, 0.3, 0.8]], [0.1, 0.02, [0.9, 0.2, 0.8]], [0.135, 0.014, [0.3, -0.1, 0.3]]], qd: 0.14, T: [-0.3, -0.05, -0.35] },
    PACE: { c: [[0.025, 0.018, [0.2, -0.3, 0.2]], [0.07, 0.026, [0.9, -0.9, 0.7]], [0.12, 0.022, [0.6, -0.5, 0.6]], [0.155, 0.014, [0.2, -0.1, 0.2]]], qd: 0.16, T: [-0.35, 0.3, -0.35] }
  };
  const AX0 = 41; // ос на нормалната морфология N (°)
  function rotXY(v, deg) { if (!deg) return v; const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; }

  /* ---------- Диагнози: име, синоними за проверка на отговора, критерии, генератор на параметри ---------- */
  const U = (r, a, b) => a + (b - a) * r(), pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
  const base = r => ({ rh: "sinus", hr: U(r, 62, 88), PR: U(r, 0.14, 0.18), morph: "N", rot: U(r, -25, 12), amp: U(r, 0.85, 1.15), Pamp: U(r, 0.85, 1.1), Pk: "n", tremor: U(r, 0.003, 0.009), wander: U(r, 0.01, 0.05), Tamp: U(r, 0.85, 1.15) });
  const X = (o, a) => Object.assign(o, a);
  const OLD = "стар|старо|преживян|прекаран|old|prior|previous|минал";
  // n: имена; full/part: регулярни изрази върху нормализирания отговор (виж norm); c: ключови критерии
  const DX = [
    { id: "normal", n: ["Нормален синусов ритъм", "Normal sinus rhythm"], full: "нормал|норма\\b|норма$|nsr|normal|без патолог|няма патолог|no patholog|синусов ритъм$|sinus rhythm$", part: "", c: ["P пред всеки QRS (положителна в I, II, aVF), ЧСС 60–100/min, PR 120–200 ms, QRS < 120 ms, QTc < 440–460 ms, ос от −30° до +90°, R расте от V1 към V5.", "P before every QRS (upright in I, II, aVF), HR 60–100/min, PR 120–200 ms, QRS < 120 ms, QTc < 440–460 ms, axis −30° to +90°, R wave grows from V1 to V5."], v: 4, gen: r => base(r) },
    { id: "sbrady", n: ["Синусова брадикардия", "Sinus bradycardia"], full: "синусова бради|sinus brady|бради.* синус", part: "бради|brady", c: ["Синусов ритъм (нормални P пред всеки QRS) с честота под 60/min. Спортисти, сън, ваготония, β-блокери, хипотиреоидизъм.", "Sinus rhythm (normal P before every QRS) slower than 60/min. Athletes, sleep, vagal tone, β-blockers, hypothyroidism."], gen: r => X(base(r), { hr: U(r, 40, 54), PR: U(r, 0.15, 0.19) }) },
    { id: "stachy", n: ["Синусова тахикардия", "Sinus tachycardia"], full: "синусова тахи|sinus tachy|тахи.* синус", part: "тахикард|tachy", c: ["Синусов ритъм над 100/min: нормална P пред всеки QRS, скъсен TP сегмент. Треска, болка, анемия, хиповолемия, симпатикус.", "Sinus rhythm faster than 100/min: normal P before every QRS, short TP segment. Fever, pain, anaemia, hypovolaemia, sympathetic drive."], gen: r => X(base(r), { hr: U(r, 108, 140), PR: U(r, 0.12, 0.15) }) },
    { id: "sarr", n: ["Синусова (дихателна) аритмия", "Sinus (respiratory) arrhythmia"], full: "синусова аритм|дихателна аритм|респираторна аритм|sinus arrhythm|respiratory arrhythm", part: "аритми|arrhythm", c: ["Нормални P и постоянен PR, но RR се скъсява при вдишване и удължава при издишване (разлика > 120 ms). Нормално при млади.", "Normal P waves and constant PR, but RR shortens on inspiration and lengthens on expiration (difference > 120 ms). Normal in the young."], gen: r => X(base(r), { hr: U(r, 58, 72), resp: U(r, 0.16, 0.22) }) },
    { id: "af", n: ["Предсърдно мъждене", "Atrial fibrillation"], full: "предсърдно мъжд|мъждене на предс|фибрилация на предс|предсърдна фибрил|atrial fib|\\baf\\b|^af$|afib|a fib|абсолютна аритм", part: "мъждене|фибрил|fibrill|неправилен ритъм|irregular", c: ["Неравномерно неравни RR („абсолютна аритмия“), няма P вълни, вместо тях дребни неправилни f вълни (най-добре във V1). QRS тесен.", "Irregularly irregular RR, no P waves, fine irregular f waves instead (best in V1). Narrow QRS."], gen: r => X(base(r), { rh: "af", hr: U(r, 72, 135), fa: U(r, 0.03, 0.07) }) },
    { id: "afl", n: ["Предсърдно трептене", "Atrial flutter"], full: "предсърдно трепт|трептене на предс|atrial flutter|flutter|флатер|трептене", part: "", c: ["Трионообразни F вълни ≈ 300/min, най-ясни в II, III, aVF; без изоелектрична линия между тях. Провеждане 2:1 (камерна честота ≈150/min), 3:1 или 4:1.", "Saw-tooth F waves at ≈300/min, clearest in II, III, aVF, with no isoelectric baseline between them. Conduction 2:1 (ventricular rate ≈150/min), 3:1 or 4:1."], gen: r => X(base(r), { rh: "flutter", ar: U(r, 280, 320), cond: pick(r, [2, 3, 4, 4]) }) },
    { id: "svt", n: ["Надкамерна тахикардия (AVNRT)", "Supraventricular tachycardia (AVNRT)"], full: "надкамерна тахи|суправентрикуларна|supraventric|\\bsvt|avnrt|avrt|пароксизмална тахи|re ?entr|ре ?ентр", part: "тесн.* тахи|narrow.* tachy|пароксизм|paroxysm", c: ["Правилна тахикардия 150–220/min с тесен QRS; P не се виждат (скрити в QRS при AVNRT). Започва и спира внезапно.", "Regular narrow-QRS tachycardia at 150–220/min; P waves are not seen (buried in the QRS in AVNRT). Abrupt onset and offset."], gen: r => X(base(r), { rh: "svt", hr: U(r, 155, 205) }) },
    { id: "pac", n: ["Предсърдни екстрасистоли", "Premature atrial contractions"], full: "предсърдн.* екстрасист|надкамерн.* екстрасист|суправентрикуларн.* екстрасист|атриални екстрасист|premature atrial|atrial (premature|ectop|extrasyst)|pacs?\\b|apc\\b|нкес\\b", part: "екстрасист|extrasyst|ectop|premature", c: ["Преждевременна P с различна форма, следвана от тесен QRS; паузата след нея не е пълна компенсаторна (синусовият възел се нулира).", "A premature P wave of different shape followed by a narrow QRS; the pause after it is not fully compensatory (the sinus node is reset)."], gen: r => X(base(r), { ect: "pac", every: pick(r, [3, 4, 5]) }) },
    { id: "pvc", n: ["Камерни екстрасистоли", "Premature ventricular contractions"], full: "камерн.* екстрасист|вентрикуларн.* екстрасист|premature ventric|ventricular (premature|ectop|extrasyst)|\\bpvc|\\bves\\b|бигемини|тригемини|bigemin|trigemin|кес\\b", part: "екстрасист|extrasyst|ectop|premature", c: ["Преждевременен широк (≥ 120 ms) бизарен QRS без P пред него, T обратна на QRS, пълна компенсаторна пауза. През удар = бигеминия, през два = тригеминия.", "A premature wide (≥ 120 ms) bizarre QRS with no preceding P, T opposite to the QRS, full compensatory pause. Every 2nd beat = bigeminy, every 3rd = trigeminy."], gen: r => X(base(r), { ect: "pvc", every: pick(r, [2, 3, 4]), erot: U(r, -70, 70) }) },
    { id: "vt", n: ["Камерна тахикардия", "Ventricular tachycardia"], full: "камерна тахи|вентрикуларна тахи|ventricular tachy|\\bvt\\b|^vt|мономорфна", part: "широк.* тахи|broad.* tachy|wide.* tachy", c: ["Правилна тахикардия с широк (≥ 120 ms) QRS, 140–220/min; AV дисоциация (P „бродят“ независимо). Животозастрашаваща.", "Regular broad-complex (≥ 120 ms) tachycardia at 140–220/min; AV dissociation (P waves march through independently). Life-threatening."], gen: r => X(base(r), { rh: "vt", hr: U(r, 145, 200), erot: U(r, -60, 60) }) },
    { id: "vf", n: ["Камерно мъждене", "Ventricular fibrillation"], full: "камерно мъжд|камерна фибрил|мъждене на камер|ventricular fib|\\bvf\\b|^vf|v fib|vfib", part: "мъждене|фибрил|fibrill|сърдечен арест|cardiac arrest|арест", c: ["Хаотични вълни с различна амплитуда и форма, без различими P, QRS и T. Няма сърдечен дебит: незабавна дефибрилация.", "Chaotic waves of varying amplitude and shape, no recognisable P, QRS or T. No cardiac output: defibrillate immediately."], v: 2, gen: r => X(base(r), { rh: "vf", vfa: U(r, 0.35, 0.8) }) },
    { id: "junct", n: ["Възлов (junctional) ритъм", "Junctional rhythm"], full: "възлов|нодален|junction|av nodal|av възлов|атриовентрикуларен ритъм|av ритъм", part: "заместващ|escape", c: ["Правилен ритъм 40–60/min с тесен QRS; P липсва или е обърната (в II, III, aVF) непосредствено след QRS — ретроградно активиране на предсърдията.", "Regular rhythm at 40–60/min with narrow QRS; P is absent or inverted (in II, III, aVF) just after the QRS — retrograde atrial activation."], gen: r => X(base(r), { rh: "junct", hr: U(r, 42, 58), retro: r() < 0.6 }) },
    { id: "av1", n: ["AV блок I степен", "First-degree AV block"], full: "(av |атриовентрикуларен )?(блок|block) (от )?1|1 (степен |ст |degree )?(av |атриовентрикуларен )?(блок|block)|av1|удълж\\S* pr|prolonged pr|long pr|pr удълж", part: "av (блок|block)|(блок|block) av", c: ["PR > 200 ms и постоянен; всяка P се провежда до камерите. Забавяне в AV възела.", "PR > 200 ms and constant; every P is conducted to the ventricles. Delay in the AV node."], gen: r => X(base(r), { PR: U(r, 0.25, 0.36) }) },
    { id: "mob1", n: ["AV блок II степен Mobitz I (Wenckebach)", "Second-degree AV block, Mobitz I (Wenckebach)"], full: "mobitz (тип )?1|мобиц (тип )?1|wenck|венкеб|венкенб|самойлов|(блок|block) 2 (степен |ст |degree )?(тип |type )?1|2 (степен |ст |degree )?(av )?(блок|block) (тип |type )?1", part: "(блок|block) 2|2 (степен |ст |degree )?(av )?(блок|block)|mobitz|мобиц", c: ["PR прогресивно се удължава от удар на удар, докато една P не се проведе (липсва QRS); после цикълът се повтаря. Блокът е в AV възела.", "PR lengthens progressively beat by beat until one P is not conducted (dropped QRS); then the cycle repeats. The block is in the AV node."], gen: r => X(base(r), { block: "wenck", wn: pick(r, [3, 4, 4]), PR: U(r, 0.16, 0.2), hr: U(r, 72, 92) }) },
    { id: "mob2", n: ["AV блок II степен Mobitz II", "Second-degree AV block, Mobitz II"], full: "mobitz (тип )?2|мобиц (тип )?2|(блок|block) 2 (степен |ст |degree )?(тип |type )?2|2 (степен |ст |degree )?(av )?(блок|block) (тип |type )?2|2 ?(:|към) ?1 (av )?(блок|block)|[34] ?:? ?[23] (av )?(блок|block)", part: "(блок|block) 2|2 (степен |ст |degree )?(av )?(блок|block)|mobitz|мобиц", c: ["PR е постоянен (нормален или удължен), но внезапно P не се провежда (3:2, 4:3). Блокът е под AV възела (His–Purkinje), често с бедрен блок; риск от пълен блок.", "PR is constant (normal or long) but a P wave is suddenly not conducted (3:2, 4:3). The block is below the AV node (His–Purkinje), often with bundle-branch block; risk of complete block."], allow: ["rbbb"], gen: r => X(base(r), { block: "mob2", ratio: pick(r, [3, 4]), morph: pick(r, ["N", "RBBB", "RBBB"]), hr: U(r, 72, 92) }) },
    { id: "av3", n: ["AV блок III степен (пълен)", "Third-degree (complete) AV block"], full: "(блок|block) 3|3 (степен |ст |degree )?(av )?(блок|block)|пълен (av )?(блок|block)|complete (heart |av )?block|av дисоциация|av dissociation|\\bchb\\b", part: "av (блок|block)|(блок|block) av", c: ["P и QRS са напълно независими: P с честота 60–100/min, бавен правилен заместващ ритъм (тесен възлов 40–60 или широк камерен 20–40/min). PR варира хаотично.", "P waves and QRS complexes are completely independent: P at 60–100/min, a slow regular escape rhythm (narrow junctional 40–60 or broad ventricular 20–40/min). PR varies randomly."], gen: r => { const w = r() < 0.6; return X(base(r), { rh: "av3", hr: U(r, 72, 95), vr: w ? U(r, 30, 40) : U(r, 42, 52), esc: w ? "ESC" : "N" }); } },
    { id: "rbbb", n: ["Десен бедрен блок (RBBB)", "Right bundle branch block (RBBB)"], full: "десен бедрен|дясн.* бедр|right bundle|\\brbbb|блок на дясното", part: "бедрен блок|bundle branch", c: ["QRS ≥ 120 ms, rSR' („М“) във V1–V2, широк закъснял S в I, aVL, V5–V6. Вторични T инверсии във V1–V3.", "QRS ≥ 120 ms, rSR' ('M' shape) in V1–V2, broad slurred S in I, aVL, V5–V6. Secondary T inversion in V1–V3."], gen: r => X(base(r), { morph: "RBBB" }) },
    { id: "lbbb", n: ["Ляв бедрен блок (LBBB)", "Left bundle branch block (LBBB)"], full: "ляв бедрен|ляв.* бедр|left bundle|\\blbbb|блок на лявото", part: "бедрен блок|bundle branch", c: ["QRS ≥ 120 ms, широк назъбен R без q в I, aVL, V5–V6, QS или rS във V1–V3. ST и T са обратни на QRS (дискордантни).", "QRS ≥ 120 ms, broad notched R without q in I, aVL, V5–V6, QS or rS in V1–V3. ST and T are opposite to the QRS (discordant)."], gen: r => X(base(r), { morph: "LBBB", rot: U(r, -25, 5) }) },
    { id: "lafb", n: ["Ляв преден хемиблок (LAFB)", "Left anterior fascicular block (LAFB)"], full: "преден хемиблок|ляв преден фасцикуларен|преден фасцикул|anterior (fascicular|hemi)|\\blafb|\\blahb", part: "хемиблок|hemiblock|ляво отклонение|left axis|ляв тип|ос.* ляво|левограм", c: ["Ляво отклонение на оста (−45° до −90°), qR в I и aVL, rS в II, III, aVF; QRS < 120 ms.", "Left axis deviation (−45° to −90°), qR in I and aVL, rS in II, III, aVF; QRS < 120 ms."], gen: r => X(base(r), { rot: U(r, -62, -48) - AX0 }) },
    { id: "lvh", n: ["Левокамерна хипертрофия", "Left ventricular hypertrophy"], full: "левокамерна хипертр|лява камерна хипертр|хипертрофия на лява|хипертрофия на лявата|left ventric.* hypertroph|\\blvh", part: "хипертроф|hypertroph", c: ["Висок волтаж: S(V1) + R(V5 или V6) > 35 mm (Соколов–Лайън), R(aVL) > 11 mm; „strain“ — ST депресия и асиметрично обърнати T във V5–V6, I, aVL.", "High voltage: S(V1) + R(V5 or V6) > 35 mm (Sokolow–Lyon), R(aVL) > 11 mm; 'strain' — ST depression and asymmetric T inversion in V5–V6, I, aVL."], gen: r => X(base(r), { morph: "LVH", amp: U(r, 0.8, 0.98), rot: U(r, -20, 5) }) },
    { id: "rvh", n: ["Деснокамерна хипертрофия", "Right ventricular hypertrophy"], full: "деснокамерна хипертр|дясна камерна хипертр|хипертрофия на дясна|хипертрофия на дясната|right ventric.* hypertroph|\\brvh", part: "хипертроф|hypertroph|дясно отклонение|right axis", c: ["Дясно отклонение на оста (> +110°), висок R във V1 (R/S > 1), дълбок S във V5–V6; често „strain“ T инверсии във V1–V3 и P pulmonale.", "Right axis deviation (> +110°), tall R in V1 (R/S > 1), deep S in V5–V6; often 'strain' T inversion in V1–V3 and P pulmonale."], gen: r => X(base(r), { morph: "RVH", rot: U(r, -8, 8), Pk: r() < 0.5 ? "pul" : "n" }) },
    { id: "wpw", n: ["WPW синдром (преексцитация)", "WPW syndrome (pre-excitation)"], full: "wpw|wolf|волф|преексцитац|pre ?excitation|делта вълн|delta wave|допълнителен път|accessory pathway", part: "къс pr|short pr|скъсен pr", c: ["Къс PR (< 120 ms), делта вълна (бавно, наклонено начало на QRS), широк QRS (> 110 ms), вторични ST–T промени. Допълнителен път (сноп на Кент).", "Short PR (< 120 ms), delta wave (slurred upstroke of the QRS), broad QRS (> 110 ms), secondary ST–T changes. Accessory pathway (bundle of Kent)."], gen: r => X(base(r), { morph: "WPW", PR: U(r, 0.09, 0.11) }) },
    { id: "stemiA", n: ["Остър преден STEMI", "Acute anterior STEMI"], full: "(преден|предностен|антериор|anterior|антеросептал|anteroseptal|предно ?септ).*(stemi|инфаркт|infarct|ми\\b|mi\\b|st елев|st elev)|(stemi|инфаркт|infarct|st елев|st elev).*(преден|предна|anterior|антериор|v1 ?v4|v2 ?v4|lad)", part: "stemi|инфаркт|infarct|st елев|st elev|елевация|elevation|исхеми|ischaem|ischem", c: ["ST елевация ≥ 2 mm във V1–V4 (често с хиперакутни T), реципрочна ST депресия в III и aVF. Оклузия на LAD.", "ST elevation ≥ 2 mm in V1–V4 (often with hyperacute T waves), reciprocal ST depression in III and aVF. LAD occlusion."], not: OLD, gen: r => { const k = U(r, 0.7, 1.1); return X(base(r), { hr: U(r, 78, 102), inj: sc([0.06, -0.14, -0.3], k), Tv: sc([0.3, 0.1, -0.55], U(r, 0.9, 1.2)) }); } },
    { id: "stemiI", n: ["Остър долен STEMI", "Acute inferior STEMI"], full: "(долен|долна|диафрагм|inferior|инфериор|задно ?диафрагм).*(stemi|инфаркт|infarct|ми\\b|mi\\b|st елев|st elev)|(stemi|инфаркт|infarct|st елев|st elev).*(долен|долна|inferior|инфериор|2 3 avf|ii iii avf|rca)", part: "stemi|инфаркт|infarct|st елев|st elev|елевация|elevation|исхеми|ischaem|ischem", c: ["ST елевация в II, III, aVF (III > II предполага RCA), реципрочна ST депресия в aVL и I. Често брадикардия или AV блок.", "ST elevation in II, III, aVF (III > II suggests the RCA), reciprocal ST depression in aVL and I. Bradycardia or AV block are common."], not: OLD, gen: r => { const k = U(r, 0.8, 1.3); return X(base(r), { hr: U(r, 52, 78), inj: sc([-0.05, 0.28, 0.05], k), Tv: [0.12, 0.45, 0.02] }); } },
    { id: "stemiL", n: ["Остър страничен (латерален) STEMI", "Acute lateral STEMI"], full: "(страничен|странична|латерал|lateral|високо ?латерал|high lateral).*(stemi|инфаркт|infarct|ми\\b|mi\\b|st елев|st elev)|(stemi|инфаркт|infarct|st елев|st elev).*(страничен|странична|латерал|lateral|i avl|lcx|циркумфлекс|circumflex)", part: "stemi|инфаркт|infarct|st елев|st elev|елевация|elevation|исхеми|ischaem|ischem", c: ["ST елевация в I, aVL и V5–V6, реципрочна ST депресия в III и aVF. LCx или диагонален клон на LAD.", "ST elevation in I, aVL and V5–V6, reciprocal ST depression in III and aVF. Circumflex or a diagonal branch of the LAD."], not: OLD, gen: r => { const k = U(r, 0.8, 1.25); return X(base(r), { hr: U(r, 70, 98), inj: sc([0.24, -0.12, 0.04], k), Tv: [0.55, -0.05, 0.05] }); } },
    { id: "stemiP", n: ["Заден (постериорен) STEMI", "Posterior STEMI"], full: "(заден|задна|постериор|posterior|задностен|базален).*(stemi|инфаркт|infarct|ми\\b|mi\\b)|(stemi|инфаркт|infarct).*(заден|задна|posterior|постериор)", part: "stemi|инфаркт|infarct|st депрес|st depress|депресия|depression|исхеми|ischaem|ischem", c: ["Хоризонтална ST депресия във V1–V3 с висок R (R/S > 1) и изправена T във V1–V2 — „огледален“ образ на елевация в задната стена (виж V7–V9). LCx или RCA.", "Horizontal ST depression in V1–V3 with a tall R (R/S > 1) and upright T in V1–V2 — the 'mirror image' of posterior-wall elevation (check V7–V9). Circumflex or RCA."], not: OLD, allow: ["isch"], gen: r => { const k = U(r, 0.85, 1.25); return X(base(r), { hr: U(r, 68, 96), inj: sc([0, 0.02, 0.24], k), xc: [[0.04, 0.012, [0, 0, -0.5]]], Tv: [0.35, 0.2, -0.35] }); } },
    { id: "oldInf", n: ["Стар долен инфаркт (патологични Q)", "Old inferior MI (pathological Q waves)"], full: "(стар|преживян|прекаран|старо|old|prior|previous|минал).*(долен|долна|inferior|инфериор)|(долен|долна|inferior).*(стар|old|prior)|патологичн.* q.*(ii|2|долн|avf)|q.*(ii iii avf|2 3 avf)", part: "патологичн.* q|pathologic.* q|q вълн|q wave|инфаркт|infarct|некроза|рубец|scar", c: ["Патологични Q (≥ 40 ms или ≥ 25% от R) в II, III, aVF, често с обърнати T; ST е изоелектричен. Прекаран долен инфаркт.", "Pathological Q waves (≥ 40 ms or ≥ 25% of R) in II, III, aVF, often with inverted T; the ST segment is isoelectric. Prior inferior MI."], gen: r => X(base(r), { xc: [[0.016, 0.009, [0.05, -0.55, 0.02]]], Tv: [0.35, -0.15, -0.1] }) },
    { id: "oldAnt", n: ["Стар преден инфаркт (QS във V1–V3)", "Old anterior MI (QS in V1–V3)"], full: "(стар|преживян|прекаран|старо|old|prior|previous|минал).*(преден|предна|anterior|антериор|антеросептал)|(преден|предна|anterior).*(стар|old|prior)|qs.*(v1|v2|v3)|лошо нарастване|poor r wave", part: "патологичн.* q|pathologic.* q|q вълн|q wave|инфаркт|infarct|некроза|рубец|scar", c: ["QS комплекси (липсва R) във V1–V3, лошо нарастване на R, често обърнати T; ST изоелектричен. Прекаран преден инфаркт.", "QS complexes (no R wave) in V1–V3, poor R-wave progression, often inverted T; isoelectric ST. Prior anterior MI."], gen: r => X(base(r), { xc: [[0.024, 0.012, [0.05, 0, 0.62]]], Tv: [0.3, 0.15, 0.25] }) },
    { id: "isch", n: ["Дифузна субендокардна исхемия (ST депресия)", "Diffuse subendocardial ischaemia (ST depression)"], full: "субендокард|nstemi|non ?st|без st елев|st депрес|st depress|депресия на st|депресии на st|st сегмент.* депрес|хоризонтална депрес|стволова|left main|ствол", part: "исхеми|ischaem|ischem|ангин|angina|инфаркт|infarct", c: ["Хоризонтална или низходяща ST депресия ≥ 1 mm в много отвеждания (I, II, V4–V6) с ST елевация в aVR. Субендокардна исхемия / NSTEMI; при елевация в aVR — стволова или многосъдова болест.", "Horizontal or down-sloping ST depression ≥ 1 mm in many leads (I, II, V4–V6) with ST elevation in aVR. Subendocardial ischaemia / NSTEMI; with aVR elevation — left main or multivessel disease."], gen: r => { const k = U(r, 0.85, 1.3); return X(base(r), { hr: U(r, 84, 110), inj: sc([-0.13, -0.13, 0.08], k), Tv: [0.12, 0.08, 0.02] }); } },
    { id: "peri", n: ["Остър перикардит", "Acute pericarditis"], full: "перикардит|pericardit", part: "дифузн.* елев|diffuse.* elev|pr депрес|pr depress", c: ["Дифузна вдлъбната ST елевация в почти всички отвеждания (без реципрочни промени освен aVR и V1), PR депресия; в aVR — PR елевация и ST депресия. Често тахикардия.", "Diffuse concave ST elevation in almost all leads (no reciprocal changes except aVR and V1), PR depression; aVR shows PR elevation and ST depression. Often tachycardia."], allow: ["stachy"], gen: r => { const k = U(r, 0.85, 1.2); return X(base(r), { hr: U(r, 92, 115), inj: sc([0.17, 0.12, -0.06], k), ish: "conc", prd: 1 }); } },
    { id: "hyperK", n: ["Хиперкалиемия", "Hyperkalaemia"], full: "хиперкали|hyperkal|висок калий|повишен калий|high potassium|хипер k|hyper k|k висок", part: "калий|kalemia|kalaemia|potassium|електролит|electrolyte", c: ["Високи, тесни, „заострени“ (палаткови) T; при по-тежка — сплескана или липсваща P, удължен PR, разширен QRS, накрая синусоидална крива.", "Tall, narrow, peaked ('tented') T waves; when more severe — flattened or absent P, long PR, widened QRS, finally a sine-wave pattern."], gen: r => { const s = pick(r, [1, 1, 2]); return X(base(r), { hr: U(r, 55, 80), hk: s, PR: s > 1 ? U(r, 0.2, 0.24) : U(r, 0.15, 0.19) }); } },
    { id: "hypoK", n: ["Хипокалиемия", "Hypokalaemia"], full: "хипокали|hypokal|нисък калий|понижен калий|low potassium|хипо k|hypo k|k нисък", part: "калий|kalemia|kalaemia|potassium|u вълн|u wave|електролит|electrolyte", c: ["Сплескани T, изразени U вълни (най-добре във V2–V3), лека ST депресия, привидно удължен QT (всъщност QU).", "Flattened T waves, prominent U waves (best in V2–V3), mild ST depression, apparently long QT (really QU)."], gen: r => X(base(r), { hypoK: 1, U: U(r, 1.2, 1.8) }) },
    { id: "hyperCa", n: ["Хиперкалциемия (къс QT)", "Hypercalcaemia (short QT)"], full: "хиперкалц|hypercalc|висок калций|повишен калций|high calcium|хипер ca|hyper ca|къс qt|скъсен qt|short qt", part: "калций|calcium|calc|електролит|electrolyte", c: ["Къс QT за сметка на скъсен ST сегмент: T започва почти веднага след QRS. Тежка хиперкалциемия: брадикардия, AV блок.", "Short QT due to a shortened ST segment: the T wave starts almost right after the QRS. Severe hypercalcaemia: bradycardia, AV block."], gen: r => X(base(r), { qtx: U(r, 0.74, 0.8), hr: U(r, 58, 75) }) },
    { id: "hypoCa", n: ["Хипокалциемия (удължен ST)", "Hypocalcaemia (long ST)"], full: "хипокалц|hypocalc|нисък калций|понижен калций|low calcium|хипо ca|hypo ca", part: "калций|calcium|calc|удължен qt|дълъг qt|long qt|prolonged qt|електролит|electrolyte", c: ["Удължен QT за сметка на дълъг, изоелектричен ST сегмент; T вълната е с нормална ширина и форма (за разлика от вродения дълъг QT).", "Long QT due to a long isoelectric ST segment; the T wave has normal width and shape (unlike congenital long QT)."], allow: ["lqt"], gen: r => X(base(r), { stx: U(r, 0.09, 0.14), hr: U(r, 62, 80) }) },
    { id: "lqt", n: ["Удължен QT (синдром на дълъг QT)", "Long QT (long QT syndrome)"], full: "удължен qt|дълъг qt|long qt|prolonged qt|lqts|qt удълж|синдром на дълъг", part: "qt", c: ["QTc > 470 ms (мъже) / > 480 ms (жени), широка или назъбена T. Вроден (каналопатия) или от лекарства (антиаритмици, макролиди, антипсихотици). Риск от torsades de pointes.", "QTc > 470 ms (men) / > 480 ms (women), broad or notched T. Congenital (channelopathy) or drug-induced (antiarrhythmics, macrolides, antipsychotics). Risk of torsades de pointes."], gen: r => X(base(r), { qtx: U(r, 1.32, 1.45), Tw: U(r, 1.3, 1.5), hr: U(r, 56, 70) }) },
    { id: "brugada", n: ["Бругада синдром (тип 1)", "Brugada syndrome (type 1)"], full: "brugad|бругад", part: "елевация.* v1|elevation.* v1|st елев|st elev|rsr|бедрен", c: ["Сводеста (coved) ST елевация ≥ 2 mm, преминаваща в обърната T, във V1–V2, с псевдо-RBBB (r'). Натриева каналопатия (SCN5A), риск от камерно мъждене.", "Coved ST elevation ≥ 2 mm descending into an inverted T wave in V1–V2, with pseudo-RBBB (r'). Sodium channelopathy (SCN5A), risk of ventricular fibrillation."], gen: r => { const k = U(r, 0.9, 1.25); return X(base(r), { inj: sc([-0.15, -0.02, -0.22], k), ish: "coved", Tv: [0.4, 0.25, 0.2], xc: [[0.083, 0.008, [-0.12, 0, -0.22]]] }); } },
    { id: "pe", n: ["Белодробна емболия (S1Q3T3)", "Pulmonary embolism (S1Q3T3)"], full: "белодроб.* емболи|бел.* тромбоемболи|тромбоемболия|pulmonary embol|\\bpe\\b|^pe$|\\bбте\\b|s1 ?q3 ?t3|остро белодробно сърце|acute cor pulmonale", part: "синусова тахи|sinus tachy|деснокамерн|right ventric|десен бедрен|right bundle|претоварване на дясн", c: ["Синусова тахикардия (най-честата находка), S1Q3T3 (дълбок S в I, Q и обърната T в III), T инверсии във V1–V3, десен бедрен блок, дясно отклонение на оста. Остро обременяване на дясната камера.", "Sinus tachycardia (the commonest finding), S1Q3T3 (deep S in I, Q wave and inverted T in III), T inversion in V1–V3, right bundle branch block, right axis shift. Acute right ventricular strain."], allow: ["stachy", "rbbb"], gen: r => X(base(r), { hr: U(r, 105, 128), PR: U(r, 0.12, 0.15), morph: pick(r, ["N", "RBBB"]), xc: [[0.015, 0.008, [0.15, -0.3, 0]], [0.074, 0.012, [-0.45, -0.05, -0.1]]], Tv: [0.35, -0.05, 0.2] }) },
    { id: "hypoth", n: ["Хипотермия (J вълни на Осборн)", "Hypothermia (Osborn J waves)"], full: "хипотерм|hypotherm|осборн|osborn|j вълн|j wave|camel", part: "брадикард|brady|тремор|tremor", c: ["Синусова брадикардия, J (Осборн) вълни — гърбица в края на QRS (II, V3–V6), удължени PR, QRS и QT, артефакт от мускулен тремор.", "Sinus bradycardia, J (Osborn) waves — a hump at the end of the QRS (II, V3–V6), long PR, QRS and QT, shivering artefact."], allow: ["sbrady"], gen: r => X(base(r), { hr: U(r, 38, 52), PR: U(r, 0.2, 0.24), J: sc([0.18, 0.22, -0.06], U(r, 0.9, 1.4)), qtx: U(r, 1.15, 1.25), tremor: U(r, 0.025, 0.045) }) },
    { id: "dig", n: ["Дигиталисов ефект", "Digoxin effect"], full: "дигоксин|дигитал|digoxin|digital|корито|reverse tick|сарказ|salvador|ладенка|чашковидн", part: "st депрес|st depress|депресия|depression|къс qt|short qt", c: ["Коритовидна („чашковидна“) ST депресия — „обратна отметка“ — в V4–V6, II; скъсен QT, сплескана T. Ефект, не непременно токсичност.", "Sagging ('reverse tick') ST depression in V4–V6, II; short QT, flattened T. An effect, not necessarily toxicity."], allow: ["isch", "hyperCa"], gen: r => X(base(r), { inj: sc([-0.13, -0.12, 0.05], U(r, 1.5, 1.9)), ish: "scoop", qtx: U(r, 0.85, 0.9), Tv: [0.12, 0.08, -0.04], rh: r() < 0.34 ? "af" : "sinus", hr: U(r, 62, 82), fa: 0.035 }) },
    { id: "paced", n: ["Камерен пейсмейкър (VVI)", "Ventricular paced rhythm (VVI)"], full: "пейс|pace|кардиостимулат|стимулат|electronic|изкуствен водач|pacemaker|vvi|ddd", part: "спайк|spike|широк qrs", c: ["Тесни вертикални импулси (спайкове) непосредствено пред всеки широк QRS с LBBB-подобна морфология и ляво отклонение на оста (стимулация от върха на дясната камера). ST–T дискордантни.", "Narrow vertical pacing spikes immediately before every broad QRS with LBBB-like morphology and left axis (pacing from the right ventricular apex). Discordant ST–T."], gen: r => X(base(r), { rh: "paced", hr: pick(r, [60, 65, 70]), pdis: r() < 0.6 }) },
    { id: "lae", n: ["Увеличено ляво предсърдие (P mitrale)", "Left atrial enlargement (P mitrale)"], full: "p mitrale|п митрале|митрал.* p|ляво предсърд|left atri|\\blae\\b|\\blaa\\b|двугърб", part: "предсърд|atrial enlarg|p вълн|p wave", c: ["Широка (≥ 120 ms) двугърба P в II („М“ форма), двуфазна P във V1 с дълбока отрицателна част (≥ 1 mm × 40 ms). Митрална стеноза, хипертония.", "Broad (≥ 120 ms) bifid P in II ('M' shape), biphasic P in V1 with a deep negative component (≥ 1 mm × 40 ms). Mitral stenosis, hypertension."], gen: r => X(base(r), { Pk: "mit", PR: U(r, 0.18, 0.2) }) },
    { id: "rae", n: ["Увеличено дясно предсърдие (P pulmonale)", "Right atrial enlargement (P pulmonale)"], full: "p pulmonale|п пулмонале|пулмонал.* p|дясно предсърд|right atri|\\brae\\b|\\braa\\b|заострен.* p|peaked p", part: "предсърд|atrial enlarg|p вълн|p wave", c: ["Висока заострена P ≥ 2,5 mm в II, III, aVF (тясна); положителна P ≥ 1,5 mm във V1. ХОББ, белодробна хипертония.", "Tall peaked P ≥ 2.5 mm in II, III, aVF (narrow); positive P ≥ 1.5 mm in V1. COPD, pulmonary hypertension."], gen: r => X(base(r), { Pk: "pul", rot: U(r, 20, 40) }) },
    { id: "lowv", n: ["Нисък волтаж", "Low QRS voltage"], full: "нисък волт|ниско волт|low volt|малък волт|перикарден излив|pericardial effus|излив", part: "волт|volt|тампонад|tamponade", c: ["Амплитуда на QRS < 5 mm във всички крайникови и < 10 mm във всички гръдни отвеждания. Перикарден излив, затлъстяване, ХОББ, хипотиреоидизъм, амилоидоза.", "QRS amplitude < 5 mm in all limb leads and < 10 mm in all chest leads. Pericardial effusion, obesity, COPD, hypothyroidism, amyloidosis."], allow: ["stachy"], gen: r => X(base(r), { amp: U(r, 0.3, 0.36), Tamp: U(r, 0.4, 0.55), Pamp: 0.7, hr: U(r, 92, 112) }) }
  ];

  // банка от случаи: всяка диагноза × v варианта (по подразбиране 3), разбъркани с фиксиран seed
  const CASES = (() => {
    const out = []; DX.forEach((d, di) => { for (let k = 0; k < (d.v || 3); k++) out.push({ dx: d.id, seed: 1009 * (di + 1) + 7919 * (k + 1) }); });
    const r = rng(20261203); for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = out[i]; out[i] = out[j]; out[j] = t; }
    out.forEach((c, i) => (c.no = i + 1)); return out;
  })();
  const DXI = {}; DX.forEach(d => (DXI[d.id] = d));

  /* ---------- Събития (P, QRS) за 10 s ---------- */
  function build(cs) {
    const r = rng(cs.seed), d = DXI[cs.dx], P = d.gen(r);
    const Ps = [], Qs = [], T0 = -1.4, T1 = 10.6, rrB = 60 / P.hr, jit = () => 1 + (r() - 0.5) * 0.025;
    const sinusLike = P.rh === "sinus";
    if (sinusLike) {
      let t = T0 + r() * rrB, k = 0, lastQ = -9;
      while (t < T1) {
        const rr = rrB * (1 + (P.resp || 0) * Math.sin(2 * Math.PI * t / 4.6)) * jit();
        let PR = P.PR, cond = true;
        if (P.block === "wenck") { const j = k % P.wn; PR = P.PR + [0, 0.12, 0.18, 0.21][j]; cond = j < P.wn - 1; }
        if (P.block === "mob2") cond = k % P.ratio !== P.ratio - 1;
        if (P.ect === "pac" && k % P.every === P.every - 1 && k > 0) {
          const tp = t - rr * 0.36; Ps.push({ t: tp, k: "pac", pr: 0.15 }); Qs.push({ t: tp + 0.15, m: P.morph, rr: rrB, sv: 1 }); lastQ = tp + 0.15;
          t = tp + rrB * jit(); k++; continue;
        }
        Ps.push({ t, k: P.Pk, pr: PR });
        if (P.ect === "pvc" && k % P.every === P.every - 1 && k > 0) { const tv = lastQ + rrB * 0.58; Qs.push({ t: tv, m: "PVC", rr: rrB, sv: 0 }); lastQ = tv; }
        else if (cond) { Qs.push({ t: t + PR, m: P.morph, rr: rrB, sv: 1 }); lastQ = t + PR; }
        k++; t += rr;
      }
    } else if (P.rh === "af") {
      let v = T0 + r() * 0.5; while (v < T1) { const rr = rrB * (0.55 + r() * 0.9); Qs.push({ t: v, m: P.morph, rr, sv: 1 }); v += rr; }
    } else if (P.rh === "flutter") {
      const fa = 60 / P.ar, ph = r() * fa; P.fph = ph; P.fper = fa; let v = ph + 0.26 - fa * 6;
      while (v < T1) { Qs.push({ t: v, m: P.morph, rr: fa * P.cond, sv: 1 }); v += fa * P.cond; }
    } else if (P.rh === "svt") {
      let v = T0 + r() * rrB; while (v < T1) { Qs.push({ t: v, m: P.morph, rr: rrB, sv: 1 }); v += rrB * (1 + (r() - 0.5) * 0.008); }
    } else if (P.rh === "vt") {
      let v = T0 + r() * rrB; while (v < T1) { Qs.push({ t: v, m: "VT", rr: rrB, sv: 0 }); v += rrB * (1 + (r() - 0.5) * 0.01); }
      let a = T0 + r(); const ra = 60 / U(r, 70, 90); while (a < T1) { Ps.push({ t: a, k: "n", pr: 0 }); a += ra; }
    } else if (P.rh === "junct") {
      let v = T0 + r() * rrB; while (v < T1) { Qs.push({ t: v, m: "N", rr: rrB, sv: 1 }); if (P.retro) Ps.push({ t: v + 0.06, k: "retro", pr: 0 }); v += rrB * jit(); }
    } else if (P.rh === "av3") {
      let a = T0 + r() * rrB; while (a < T1) { Ps.push({ t: a, k: "n", pr: 0 }); a += rrB * jit(); }
      const rv = 60 / P.vr; let v = T0 + r() * rv; while (v < T1) { Qs.push({ t: v, m: P.esc, rr: rv, sv: P.esc === "N" ? 1 : 0 }); v += rv; }
    } else if (P.rh === "paced") {
      let v = T0 + r() * rrB; while (v < T1) { Qs.push({ t: v, m: "PACE", rr: rrB, sv: 0, spk: 1 }); v += rrB; }
      if (P.pdis) { const ra = 60 / U(r, 72, 90); let a = T0 + r(); while (a < T1) { Ps.push({ t: a, k: "n", pr: 0 }); a += ra; } }
    }
    // шум на линията: по отвеждане (дрейф + мускулен тремор), детерминиран
    P.noise = LEADS.map(() => ({ ph: r() * 6.28, f: 0.12 + r() * 0.2, ph2: r() * 6.28, s: Math.floor(r() * 1e6) }));
    P.vfp = [r(), r(), r(), r(), r(), r()].map(x => x * 6.28);
    return { P, Ps, Qs, d };
  }

  const QTof = (P, rr, qd) => (0.37 * Math.cbrt(Math.max(0.3, rr)) * (P.qtx || 1)) + (qd - 0.09) + (P.stx || 0);

  // сърдечният вектор в момент t
  function vec(E, t, v) {
    const P = E.P; v[0] = v[1] = v[2] = 0;
    const add = (a, k) => { if (!k) return; v[0] += a[0] * k; v[1] += a[1] * k; v[2] += a[2] * k; };
    if (P.rh === "vf") {
      const a = P.vfa * (0.65 + 0.35 * Math.sin(t * 1.1 + P.vfp[5]));
      v[0] = a * (Math.sin(t * 2 * Math.PI * 4.6 + P.vfp[0]) + 0.5 * Math.sin(t * 2 * Math.PI * 6.9 + P.vfp[1]));
      v[1] = a * (Math.sin(t * 2 * Math.PI * 5.3 + P.vfp[2]) + 0.45 * Math.sin(t * 2 * Math.PI * 3.7 + P.vfp[3]));
      v[2] = a * 0.8 * Math.sin(t * 2 * Math.PI * 4.1 + P.vfp[4]);
      return v;
    }
    const hk = P.hk || 0, pa = (P.Pamp || 1) * (hk > 1 ? 0.3 : hk ? 0.75 : 1) * (P.amp < 0.5 ? 0.8 : 1);
    for (let i = 0; i < E.Ps.length; i++) {
      const e = E.Ps[i], x = t - e.t; if (x < -0.03 || x > 0.42) continue;
      if (e.k === "n") { add([0.03, 0.13, -0.08], 0.85 * pa * g(x, 0.035, 0.017)); add([0.13, 0.05, 0.07], 0.85 * pa * g(x, 0.067, 0.018)); }
      else if (e.k === "mit") { add([0.04, 0.12, -0.08], 0.85 * pa * g(x, 0.035, 0.018)); add([0.15, 0.08, 0.2], 0.9 * pa * g(x, 0.088, 0.02)); }
      else if (e.k === "pul") { add([0.06, 0.29, -0.14], 0.9 * pa * g(x, 0.038, 0.016)); add([0.1, 0.05, 0.05], 0.7 * pa * g(x, 0.065, 0.016)); }
      else if (e.k === "retro") add([-0.04, -0.15, 0.05], 0.8 * pa * g(x, 0.03, 0.018));
      else if (e.k === "pac") { add([0.11, 0.02, 0.06], 0.85 * pa * g(x, 0.032, 0.015)); add([0.05, 0.08, -0.02], 0.8 * pa * g(x, 0.06, 0.016)); }
      if (P.prd && e.pr) add([-0.06, -0.12, 0.05], 0.9 * ss(0.085, 0.115, x) * (1 - ss(e.pr - 0.01, e.pr + 0.015, x)));
    }
    if (P.rh === "af" && P.fa) { const f = P.fa, n1 = Math.sin(2 * Math.PI * 6.3 * t + 1.3 * Math.sin(2 * Math.PI * 0.7 * t)), n2 = Math.sin(2 * Math.PI * 7.4 * t + 2 + Math.sin(2 * Math.PI * 1.1 * t)); v[0] += f * 0.3 * n1; v[1] += f * 0.7 * n2; v[2] -= f * 1.4 * (0.6 * n1 + 0.4 * n2); }
    if (P.rh === "flutter") { const ph = ((t - P.fph) / P.fper % 1 + 1) % 1, saw = ph < 0.78 ? -(ph / 0.78) : -(1 - (ph - 0.78) / 0.22), s = saw + 0.5; v[0] += -0.03 * s; v[1] += 0.24 * s; v[2] += 0.05 * s; }
    for (let i = 0; i < E.Qs.length; i++) {
      const e = E.Qs[i], x = t - e.t; if (x < -0.03 || x > 1.0) continue;
      const M = MORPH[e.m], sv = e.sv, wx = hk > 1 && sv ? 1.45 : 1, qd = M.qd * wx, am = (sv ? P.amp : Math.max(P.amp, 0.85));
      const rot = sv ? (P.rot || 0) : (P.erot || 0) * (e.m === "PACE" || e.m === "ESC" ? 0 : 1);
      for (let j = 0; j < M.c.length; j++) { const c = M.c[j], k = g(x, c[0] * wx, c[1] * wx); if (k) add(rotXY(c[2], rot), k * am * (hk > 1 ? 0.8 : 1)); }
      if (sv && P.xc) for (let j = 0; j < P.xc.length; j++) { const c = P.xc[j], k = g(x, c[0], c[1]); if (k) add(rotXY(c[2], rot), k * am); }
      const qt = QTof(P, e.rr, qd), Tw = (P.Tw || 1) * Math.cbrt(Math.min(1.2, Math.max(0.35, e.rr)));
      let Tv = sv ? (P.Tv || M.T) : M.T, tw1 = 0.06 * Tw, tw2 = 0.042 * Tw, tp = qt - 0.075 * Tw, ta = sv ? (P.Tamp || 1) : 1;
      if (hk && sv) { Tv = sc([0.62, 0.55, -0.35], hk > 1 ? 1.25 : 1); tw1 = 0.03; tw2 = 0.026; tp = qt - 0.1; ta = 1; }
      if (P.hypoK && sv) { Tv = [0.1, 0.08, -0.04]; ta = 1; }
      if (sv && P.qtx && P.qtx < 0.82) { tw1 = 0.045; }                     // хиперкалциемия: T тръгва веднага след QRS
      add(rotXY(Tv, sv ? (P.rot || 0) * 0.6 : 0), ta * (x < tp ? g(x, tp, tw1) : g(x, tp, tw2)));
      if (sv) {
        if (P.hypoK) { add([0.07, 0.09, -0.14], P.U * g(x, qt + 0.075, 0.042)); add([-0.04, -0.05, 0.03], ss(qd, qd + 0.03, x) * (1 - ss(qt - 0.03, qt + 0.03, x))); }
        else if (!hk) add([0.01, 0.01, -0.035], g(x, qt + 0.08, 0.035));
        const inj = P.inj || M.inj;
        if (inj) {
          let s;
          if (P.ish === "coved") s = ss(qd - 0.012, qd + 0.004, x) * Math.max(0, 1 - Math.pow(Math.max(0, x - qd) / (tp - qd + 0.02), 1.3));
          else if (P.ish === "scoop") s = ss(qd - 0.01, qd + 0.02, x) * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - qd) / (qt - qd - 0.02))));
          else if (P.ish === "conc") s = ss(qd - 0.01, qd + 0.03, x) * (1 - ss(tp - 0.04, qt, x));
          else s = ss(qd - 0.01, qd + 0.02, x) * (1 - ss(tp - 0.05, qt - 0.01, x));
          add(rotXY(inj, (P.rot || 0) * 0.5), s);
        }
        if (P.J) add(P.J, g(x, qd + 0.006, 0.014));
      }
    }
    return v;
  }

  // проби: 500 Hz, 10 s → { lead: Float32Array }
  const FS = 500;
  function signals(cs) {
    const E = build(cs), n = 10 * FS + 1, out = {}; LEADS.forEach(k => (out[k] = new Float32Array(n)));
    const v = [0, 0, 0], o = {};
    for (let i = 0; i < n; i++) {
      const t = i / FS; vec(E, t, v); project(v, o);
      for (let li = 0; li < 12; li++) {
        const k = LEADS[li], nz = E.P.noise[li];
        const wan = (E.P.wander || 0) * (Math.sin(2 * Math.PI * nz.f * t + nz.ph) + 0.4 * Math.sin(2 * Math.PI * nz.f * 2.7 * t + nz.ph2));
        const tr = (E.P.tremor || 0) * (Math.sin(t * 2 * Math.PI * 31 + nz.ph) * Math.sin(t * 2 * Math.PI * 7.3 + nz.ph2) + 0.6 * Math.sin(t * 2 * Math.PI * 47 + li));
        out[k][i] = o[k] + wan + tr;
      }
    }
    return { E, sig: out };
  }
  // пейсмейкърните спайкове са по-тесни от 2 ms: добавяме ги отделно при рисуване
  function spikes(E) { return E.Qs.filter(q => q.spk).map(q => q.t - 0.006); }

  // измервания (за обяснението след отговора)
  function measure(E) {
    const P = E.P, q = E.Qs.filter(e => e.t >= 0 && e.t <= 10), m = { hr: null, pr: null, qrs: null, qt: null, qtc: null, axis: null };
    if (P.rh === "vf") return m;
    if (q.length > 1) m.hr = Math.round(60 * (q.length - 1) / (q[q.length - 1].t - q[0].t));
    const sv = q.find(e => e.sv) || q[0]; if (!sv) return m;
    const M = MORPH[sv.m], wx = (P.hk || 0) > 1 && sv.sv ? 1.45 : 1, qd = M.qd * wx;
    m.qrs = Math.round(qd * 1000 / 5) * 5;
    if (P.rh === "sinus" && !P.block) m.pr = Math.round(P.PR * 1000 / 5) * 5;
    if (P.block === "mob2") m.pr = Math.round(P.PR * 1000 / 5) * 5;
    const rrm = q.length > 1 ? (q[q.length - 1].t - q[0].t) / (q.length - 1) : sv.rr;
    const qt = QTof(P, sv.rr, qd) + 0.03; m.qt = Math.round(qt * 1000 / 5) * 5; m.qtc = Math.round(qt / Math.sqrt(rrm) * 1000 / 5) * 5;
    if (P.hypoK) m.qt = m.qtc = null;
    // ос: нетна площ на QRS в I и aVF за един удар
    const v = [0, 0, 0], o = {}; let aI = 0, aF = 0; const Q1 = { P, Ps: [], Qs: [Object.assign({}, sv, { t: 0 })] };
    for (let x = -0.01; x <= qd + 0.01; x += 0.001) { vec(Q1, x, v); project(v, o); aI += o.I; aF += o.aVF; }
    m.axis = Math.round(Math.atan2(aF, aI) * 180 / Math.PI);
    return m;
  }

  /* ---------- Проверка на отговора ---------- */
  function norm(s) {
    s = String(s || "").toLowerCase().replace(/ё/g, "е").replace(/[’'`"„“”«»]/g, "").replace(/[^a-zа-я0-9:]+/g, " ").replace(/\s+/g, " ").trim();
    const W = { iii: "3", ii: "2", i: "1", iv: "4", "ав": "av", "първа": "1", "първи": "1", "втора": "2", "втори": "2", "трета": "3", "трети": "3", first: "1", second: "2", third: "3", "1ва": "1", "2ра": "2", "3та": "3", "мобитц": "mobitz", "мобиц": "mobitz", "мобитз": "mobitz" };
    return s.split(" ").map(w => (W[w] != null ? W[w] : w)).join(" ");
  }
  // \b не работи с кирилица: в началото на алтернатива е излишен (префиксът е „начало или интервал“), в края → „интервал или край“
  const RE = {}; const re = src => (RE[src] = RE[src] || new RegExp("(?:^| )(?:" + src.replace(/(^|\|)\\b/g, "$1").replace(/\\b/g, "(?= |$)") + ")"));
  const isFull = (d, s) => !!d.full && re(d.full).test(s) && !(d.not && re(d.not).test(s));
  function grade(dxId, ans) {
    const d = DXI[dxId], s = norm(ans); if (!s) return 0;
    if (isFull(d, s) || norm(d.n[0]) === s || norm(d.n[1]) === s) return 2;
    // отговорът е друга конкретна диагноза → грешен (освен ако е близка, d.allow)
    if (DX.some(x => x.id !== dxId && !(d.allow || []).includes(x.id) && isFull(x, s))) return 0;
    if (d.part && re(d.part).test(s)) return 1;
    return 0;
  }

  const API = { DX, CASES, MORPH, LEADS, build, signals, measure, grade, norm, spikes, vec, project, FS };
  if (typeof module !== "undefined" && module.exports) { module.exports = API; }
  if (typeof document === "undefined") return;
  window.ECGR = API;

  /* ---------- 2. Интерфейс ---------- */
  const EN = (window.__EN = window.__EN || {});
  const isEN = () => window.PHYS_LANG === "en";
  const tx = (bg, en) => { if (en) EN[bg] = en; return isEN() ? en : bg; };
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const st = (typeof store !== "undefined") ? store : { get: (k, d) => d, set: () => {} };
  const nm = d => (isEN() ? d.n[1] : d.n[0]);
  DX.forEach(d => { EN[d.n[0]] = d.n[1]; EN[d.c[0]] = d.c[1]; });

  const CSS = `
.ecgr-entry{display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px}
.ecgr-entry .ecgr-tx{flex:1 1 260px;min-width:0}
.ecgr-entry h3{margin:0 0 4px}
.ecgr-entry p{margin:0;color:var(--muted)}
.ecgr-ovl{position:fixed;inset:0;z-index:2000;background:rgba(18,20,26,.5);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);display:flex;justify-content:center;align-items:stretch;padding:max(10px,env(safe-area-inset-top)) 10px max(10px,env(safe-area-inset-bottom));overscroll-behavior:contain}
.ecgr-box{background:var(--panel,#fff);color:var(--ink,#1D1D1F);border-radius:18px;width:100%;max-width:1180px;overflow:auto;-webkit-overflow-scrolling:touch;padding:14px 16px 18px;box-shadow:0 20px 60px rgba(0,0,0,.28);outline:none}
html body .ecgr-ovl .ecgr-box:focus,html body .ecgr-ovl .ecgr-box:focus-visible{outline:none!important}
.ecgr-hd{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;margin-bottom:10px}
.ecgr-hd h2{margin:0;font-size:20px;flex:1 1 auto}
.ecgr-hd .ecgr-no{font-variant-numeric:tabular-nums;color:var(--muted);font-size:15px}
.ecgr-x{min-width:44px;min-height:44px;font-size:24px;line-height:1}
.ecgr-paper{position:relative;width:100%;overflow-x:auto;overflow-y:hidden;border-radius:10px;border:1px solid var(--line,rgba(29,29,31,.12));background:#FFF6F7;touch-action:pan-x pan-y}
.ecgr-paper canvas{display:block}
.ecgr-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0 2px;color:var(--muted);font-size:14px}
.ecgr-tools .sp{flex:1}
.ecgr-ans{margin-top:12px}
.ecgr-ans label{display:block;font-weight:600;margin-bottom:6px}
.ecgr-row{display:flex;gap:8px;flex-wrap:wrap}
.ecgr-row input{flex:1 1 260px;min-height:46px;font-size:17px;padding:8px 12px;border-radius:12px;border:1px solid var(--line,rgba(29,29,31,.2));background:var(--chip,#F1F2F4);color:inherit;min-width:0}
.ecgr-row input:focus{outline:2px solid var(--pri,#C8102E);outline-offset:1px}
.ecgr-row .b{min-height:46px}
.ecgr-res{margin-top:12px;border-radius:12px;padding:12px 14px;background:var(--chip,#F1F2F4);line-height:1.5}
.ecgr-res .v{font-weight:700;font-size:17px;margin-bottom:4px}
.ecgr-res .v.ok{color:var(--ok,#0A60D6)}.ecgr-res .v.half{color:#A50D26}.ecgr-res .v.no{color:var(--err,#C2410C)}
.ecgr-res .ms{font-variant-numeric:tabular-nums;color:var(--muted);font-size:15px;margin-top:6px}
.ecgr-nav{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
@media (max-width:700px){.ecgr-ovl{padding:0}.ecgr-box{border-radius:0;padding:10px 12px 16px}.ecgr-hd h2{font-size:18px}}
`;
  function ensureCss() { if (document.getElementById("ecgr-css")) return; const s = document.createElement("style"); s.id = "ecgr-css"; s.textContent = CSS; document.head.appendChild(s); }

  // рисуване на ЕКГ листа: 3×4 отвеждания по 2,5 s + ритъмна лента II (10 s), 25 mm/s, 10 mm/mV
  const ROWS = [["I", "aVR", "V1", "V4"], ["II", "aVL", "V2", "V5"], ["III", "aVF", "V3", "V6"]];
  const WMM = 262, HMM = 148, X0 = 9, RH = 32, TOP = 26;
  function draw(cv, S, ppm, A) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(WMM * ppm), H = Math.round(HMM * ppm);
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = "#FFF6F7"; c.fillRect(0, 0, W, H);
    const fine = ppm * dpr >= 3.2;
    if (fine) { c.strokeStyle = "rgba(200,16,46,.13)"; c.lineWidth = 1 / dpr; c.beginPath(); for (let x = 0; x <= WMM; x++) if (x % 5) { const px = Math.round(x * ppm * dpr) / dpr + 0.5 / dpr; c.moveTo(px, 0); c.lineTo(px, H); } for (let y = 0; y <= HMM; y++) if (y % 5) { const py = Math.round(y * ppm * dpr) / dpr + 0.5 / dpr; c.moveTo(0, py); c.lineTo(W, py); } c.stroke(); }
    c.strokeStyle = "rgba(200,16,46,.36)"; c.lineWidth = Math.max(1, ppm * 0.22) / (fine ? 1 : 1.3); c.beginPath();
    for (let x = 0; x <= WMM; x += 5) { const px = Math.round(x * ppm) + 0.5; c.moveTo(px, 0); c.lineTo(px, H); }
    for (let y = 0; y <= HMM; y += 5) { const py = Math.round(y * ppm) + 0.5; c.moveTo(0, py); c.lineTo(W, py); } c.stroke();
    const sig = S.sig, mmS = 25, mmMV = 10, base = ri => (ri * RH + TOP) * ppm;
    c.strokeStyle = "#16161A"; c.lineWidth = Math.max(1.1, ppm * 0.34); c.lineJoin = "round"; c.lineCap = "round";
    const fs = Math.max(11, Math.round(ppm * 3.4));
    c.font = `600 ${fs}px Commissioner, system-ui, sans-serif`; c.fillStyle = "#1D1D1F";
    const spk = spikes(S.E);
    const seg = (lead, t0, t1, xmm, y0) => {
      const a = sig[lead], i0 = Math.max(0, Math.round(t0 * FS)), i1 = Math.min(a.length - 1, Math.round(t1 * FS));
      c.beginPath();
      for (let i = i0; i <= i1; i++) { const px = (xmm + (i / FS - t0) * mmS) * ppm, py = y0 - a[i] * mmMV * ppm; i === i0 ? c.moveTo(px, py) : c.lineTo(px, py); }
      c.stroke();
      if (spk.length) { const L = {}; project([-0.3, -0.75, 0.38], L); const h = L[lead] * mmMV * ppm; c.beginPath(); spk.forEach(ts => { if (ts < t0 || ts > t1) return; const px = (xmm + (ts - t0) * mmS) * ppm, i = Math.round(ts * FS), py = y0 - (a[i] || 0) * mmMV * ppm; c.moveTo(px, py); c.lineTo(px, py - h); }); c.lineWidth = Math.max(1, ppm * 0.22); c.stroke(); c.lineWidth = Math.max(1.1, ppm * 0.34); }
    };
    const cal = (y0) => { const x = 2 * ppm, w = 5 * ppm, h = 10 * ppm; c.beginPath(); c.moveTo(x - ppm, y0); c.lineTo(x, y0); c.lineTo(x, y0 - h); c.lineTo(x + w, y0 - h); c.lineTo(x + w, y0); c.lineTo(x + w + ppm * 1.5, y0); c.stroke(); };
    ROWS.forEach((row, ri) => {
      const y0 = base(ri); cal(y0);
      row.forEach((ld, ci) => {
        const t0 = ci * 2.5, xm = X0 + ci * 62.5; seg(ld, t0, t0 + 2.5, xm, y0);
        c.fillText(ld, (xm + 1.2) * ppm, y0 - 10.5 * ppm);
        if (ci) { c.save(); c.lineWidth = Math.max(1, ppm * 0.3); c.beginPath(); c.moveTo(xm * ppm, y0 - 3 * ppm); c.lineTo(xm * ppm, y0 + 3 * ppm); c.stroke(); c.restore(); }
      });
    });
    const y3 = base(3); cal(y3); seg("II", 0, 10, X0, y3); c.fillText("II", (X0 + 1.2) * ppm, y3 - 10.5 * ppm);
    c.font = `500 ${Math.max(11, Math.round(ppm * 2.8))}px Commissioner, system-ui, sans-serif`; c.fillStyle = "#5E5E63";
    c.fillText("25 mm/s · 10 mm/mV", (X0 + 1) * ppm, (HMM - 2.2) * ppm);
    if (A) annotate(c, S, ppm, A.m, A.d);
  }

  /* ---------- Бележки върху ЕКГ след отговора: засегнатите отвеждания, интервалите, ритъмът ---------- */
  // норми: ЧСС 60–100/min, PR 120–200 ms, QRS < 120 ms, QTc 350–460 ms, ос −30°…+90°
  const FLAG = m => ({ hr: m.hr == null ? 0 : m.hr < 60 ? -1 : m.hr > 100 ? 1 : 0, pr: m.pr == null ? 0 : m.pr < 120 ? -1 : m.pr > 200 ? 1 : 0, qrs: m.qrs != null && m.qrs >= 120 ? 1 : 0, qtc: m.qtc == null ? 0 : m.qtc < 350 ? -1 : m.qtc > 460 ? 1 : 0, axis: m.axis == null ? 0 : m.axis < -30 ? -1 : m.axis > 90 ? 1 : 0 });
  const ARW = f => (f > 0 ? " ↑" : f < 0 ? " ↓" : "");
  const LIMBS = ["I", "II", "III", "aVR", "aVL", "aVF"], CHEST = ["V1", "V2", "V3", "V4", "V5", "V6"];
  const ANN = {
    sbrady: { R: ["rr"] }, stachy: { R: ["rr"] }, sarr: { R: ["rr"] },
    af: { R: ["rr", "noP"], L: [[["V1"], ["f вълни", "f waves"]]] },
    afl: { R: ["F"], L: [[["II", "III", "aVF"], ["F вълни", "F waves"]]] },
    svt: { R: ["noP", "rr"] }, pac: { R: ["ect", "P"] }, pvc: { R: ["ect"] },
    vt: { R: ["diss"], L: [[["V1", "V6"], ["широк QRS", "broad QRS"]]] }, vf: { R: ["vf"] },
    junct: { R: ["junct"] }, av1: { R: ["P"] }, mob1: { R: ["prs", "P"] }, mob2: { R: ["prs", "P"] }, av3: { R: ["diss"] },
    rbbb: { L: [[["V1", "V2"], ["rSR'", "rSR'"]], [["I", "V6"], ["широк S", "broad S"]]] },
    lbbb: { L: [[["V1"], ["QS / rS", "QS / rS"]], [["I", "aVL", "V6"], ["широк R", "broad R"]]] },
    lafb: { L: [[["I", "aVL"], ["qR", "qR"]], [["II", "III", "aVF"], ["rS", "rS"]]] },
    lvh: { L: [[["V1"], ["дълбок S", "deep S"]], [["V5"], ["висок R", "tall R"]], [["V6", "aVL"], ["strain", "strain"]]], sok: 1 },
    rvh: { L: [[["V1"], ["висок R", "tall R"]], [["V5", "V6"], ["дълбок S", "deep S"]], [["I"], ["ос надясно", "right axis"]]] },
    wpw: { L: [[["I", "V4", "V5"], ["делта", "delta"]]] },
    stemiA: { L: [[["V1", "V2", "V3", "V4"], ["ST↑", "ST↑"]], [["III", "aVF"], ["ST↓", "ST↓"]]] },
    stemiI: { L: [[["II", "III", "aVF"], ["ST↑", "ST↑"]], [["I", "aVL"], ["ST↓", "ST↓"]]] },
    stemiL: { L: [[["I", "aVL", "V5", "V6"], ["ST↑", "ST↑"]], [["III", "aVF"], ["ST↓", "ST↓"]]] },
    stemiP: { L: [[["V1", "V2", "V3"], ["ST↓ + висок R", "ST↓ + tall R"]]] },
    oldInf: { L: [[["II", "III", "aVF"], ["патол. Q", "path. Q"]]] },
    oldAnt: { L: [[["V1", "V2", "V3"], ["QS", "QS"]]] },
    isch: { L: [[["I", "II", "V4", "V5", "V6"], ["ST↓", "ST↓"]], [["aVR"], ["ST↑", "ST↑"]]] },
    peri: { L: [[["I", "II", "aVF", "V3", "V4", "V5", "V6"], ["ST↑ PR↓", "ST↑ PR↓"]], [["aVR"], ["ST↓ PR↑", "ST↓ PR↑"]]] },
    hyperK: { L: [[["V2", "V3", "V4"], ["заострени T", "peaked T"]]] },
    hypoK: { L: [[["V2", "V3"], ["U вълна", "U wave"]], [["II"], ["плоска T", "flat T"]]] },
    hyperCa: { L: [[["II", "V3"], ["къс ST", "short ST"]]] }, hypoCa: { L: [[["II", "V3"], ["дълъг ST", "long ST"]]] },
    lqt: { L: [[["II", "V3"], ["широка T", "broad T"]]] },
    brugada: { L: [[["V1", "V2"], ["сводест ST↑", "coved ST↑"]]] },
    pe: { L: [[["I"], ["S1", "S1"]], [["III"], ["Q3 T3", "Q3 T3"]], [["V1", "V2", "V3"], ["T↓", "T↓"]]] },
    hypoth: { L: [[["II", "V4", "V5", "V6"], ["J вълна", "J wave"]]] },
    dig: { L: [[["II", "V5", "V6"], ["ST↓ корито", "sagging ST↓"]]] },
    paced: { R: ["spk"] },
    lae: { L: [[["II"], ["широка P", "broad P"]], [["V1"], ["P −", "neg. P"]]] },
    rae: { L: [[["II", "III", "aVF"], ["висока P", "tall P"]]] },
    lowv: { L: [[LIMBS, ["< 5 mm", "< 5 mm"]], [CHEST, ["< 10 mm", "< 10 mm"]]] }
  };
  function annotate(c, S, ppm, m, d) {
    const A = ANN[d.id] || {}, E = S.E, P = E.P, R = A.R || [], mm = v => v * ppm, fs = Math.max(11, Math.round(ppm * 2.6));
    const BLUE = "#0A60D6", BAD = "#A50D26", F = FLAG(m), y3 = mm(3 * RH + TOP), xr = t => mm(X0 + t * 25);
    c.save(); c.font = `600 ${fs}px Commissioner, system-ui, sans-serif`; c.textBaseline = "middle"; c.lineCap = "butt";
    const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    const chip = (t, x, y, bad, al) => {
      const w = c.measureText(t).width + fs * 0.9, h = fs * 1.5; let x0 = al === "r" ? x - w : al === "c" ? x - w / 2 : x;
      x0 = Math.max(1, Math.min(mm(WMM) - w - 1, x0));
      c.fillStyle = "rgba(255,255,255,.95)"; c.strokeStyle = bad ? BAD : BLUE; c.lineWidth = bad ? 1.8 : 1.2; rr(x0, y - h / 2, w, h, h / 2); c.fill(); c.stroke();
      c.fillStyle = bad ? BAD : BLUE; c.fillText(t, x0 + fs * 0.45, y + 0.5); return x0 + w;
    };
    const txt = (t, x, y, bad) => { c.fillStyle = bad ? BAD : BLUE; c.textAlign = "center"; c.fillText(t, x, y); c.textAlign = "left"; };
    // 1. засегнатите отвеждания
    (A.L || []).forEach(([leads, lab]) => leads.forEach(ld => {
      let ri = -1, ci = -1; ROWS.forEach((row, r) => { const k = row.indexOf(ld); if (k >= 0) { ri = r; ci = k; } }); if (ri < 0) return;
      const x = mm(X0 + ci * 62.5) + 2, y = mm(ri * RH + TOP - 14), w = mm(62.5) - 4, h = mm(26.5);
      c.fillStyle = "rgba(10,96,214,.07)"; c.strokeStyle = BLUE; c.lineWidth = Math.max(1.5, ppm * 0.45); rr(x, y, w, h, mm(2)); c.fill(); c.stroke();
      chip(isEN() ? lab[1] : lab[0], x + w - 3, y + fs * 0.95, false, "r");
    }));
    // 2. стойности в горната лента; отклоненията от нормата са тъмночервени със стрелка
    let hx = mm(X0);
    const hy = mm(4.2), hv = [[tx("ЧСС", "HR") + " " + (m.hr == null ? "—" : m.hr + "/min") + ARW(F.hr), F.hr], ["PR " + (m.pr == null ? "—" : m.pr + " ms") + ARW(F.pr), F.pr], ["QRS " + (m.qrs == null ? "—" : m.qrs + " ms") + ARW(F.qrs), F.qrs], ["QTc " + (m.qtc == null ? "—" : m.qtc + " ms") + ARW(F.qtc), F.qtc], [tx("ос ", "axis ") + fmtAx(m.axis) + (F.axis < 0 ? tx(" (наляво)", " (left)") : F.axis > 0 ? tx(" (надясно)", " (right)") : ""), F.axis]];
    if (A.sok) { let mn = 0, mx = 0; S.sig.V1.forEach(v => { if (v < mn) mn = v; }); S.sig.V5.forEach(v => { if (v > mx) mx = v; }); const so = Math.round((mx - mn) * 10); hv.push([`S V1 + R V5 = ${so} mm` + (so > 35 ? " ↑" : ""), so > 35 ? 1 : 0]); }
    if (P.rh !== "vf") hv.forEach(([t, f]) => { hx = chip(t, hx, hy, !!f) + fs * 0.5; });
    // 3. интервали върху ритъмната лента (един удар)
    const qs = E.Qs.filter(q => q.t > 0.05 && q.t < 9.85), ps = E.Ps.filter(p => p.t > 0.02 && p.t < 9.9);
    const pOf = q => ps.find(p => p.t < q.t - 0.05 && p.t > q.t - 0.48 && p.k !== "retro");
    const lw = Math.max(1.4, ppm * 0.4), bracket = (t0, t1, y, bad) => { const a = xr(t0), b = xr(t1); c.strokeStyle = bad ? BAD : BLUE; c.lineWidth = lw; c.beginPath(); c.moveTo(a, y - mm(1.3)); c.lineTo(a, y + mm(1.3)); c.moveTo(a, y); c.lineTo(b, y); c.moveTo(b, y - mm(1.3)); c.lineTo(b, y + mm(1.3)); c.stroke(); };
    const cb = P.rh === "vf" ? null : qs.find(q => q.sv && q.t > 2.6 && q.t < 8) || qs.find(q => q.t > 2.6 && q.t < 8);
    if (cb) {
      const M = MORPH[cb.m], qd = M.qd * ((P.hk || 0) > 1 && cb.sv ? 1.45 : 1), qt = QTof(P, cb.rr, qd) + 0.03, pb = (P.rh === "sinus") ? pOf(cb) : null;
      const yA = y3 + Math.max(mm(8), fs * 0.95), yB = yA + Math.max(mm(6), fs * 1.7);
      if (pb) { const pr = Math.round((cb.t - pb.t) * 1000), f = pr > 200 ? 1 : pr < 120 ? -1 : 0; bracket(pb.t, cb.t, yA, f); chip("PR " + pr + " ms" + ARW(f), xr(pb.t) - 3, yA, !!f, "r"); }
      bracket(cb.t, cb.t + qd, yA, F.qrs); chip("QRS " + m.qrs + " ms" + ARW(F.qrs), xr(cb.t + qd) + 4, yA, !!F.qrs);
      if (!P.hypoK) { bracket(cb.t, cb.t + qt, yB, F.qtc); chip("QT " + Math.round(qt * 1000) + " ms · QTc " + m.qtc + ARW(F.qtc), xr(cb.t + qt) + 4, yB, !!F.qtc); }
    }
    // 4. ритъм
    const yP = y3 - mm(5.5), yT = y3 - mm(15.5), yR = y3 + mm(19.5);
    const conducted = p => qs.some(q => q.t > p.t + 0.06 && q.t < p.t + (p.pr || 0.2) + 0.12);
    let note = null, nb = false;
    if (R.includes("P") || R.includes("diss")) ps.forEach(p => { if (p.k === "retro") return; const bl = (P.rh === "sinus") && !conducted(p) && !qs.some(q => !q.sv && Math.abs(q.t - p.t) < 0.5); txt(bl ? "P!" : "P", xr(p.t + 0.05), yP, bl); if (bl) nb = true; });
    if (nb) note = [tx("P! = непроведена P", "P! = non-conducted P"), 1];
    if (R.includes("diss")) note = [tx("P и QRS независими (AV дисоциация)", "P and QRS independent (AV dissociation)"), 1];
    if (R.includes("prs")) { let last = -1e9; qs.forEach(q => { const p = pOf(q); if (!p || !q.sv) return; const x = (xr(p.t) + xr(q.t)) / 2, t = String(Math.round((q.t - p.t) * 1000)); if (x - last < c.measureText(t).width + 6) return; txt(t, x, y3 - mm(9.5), q.t - p.t > 0.2); last = x; }); }
    if (R.includes("rr")) { let last = -1e9; for (let i = 1; i < qs.length; i++) { const x = (xr(qs[i - 1].t) + xr(qs[i].t)) / 2, t = String(Math.round((qs[i].t - qs[i - 1].t) * 1000)); if (x - last < c.measureText(t).width + 8) continue; txt(t, x, yR, false); last = x; } chip(tx("RR, ms", "RR, ms"), mm(WMM - 2), yR, false, "r"); }
    if (R.includes("ect")) { qs.forEach(q => { if (q.m === "PVC") chip(tx("КЕС", "PVC"), xr(q.t + 0.06), yT, true, "c"); }); ps.forEach(p => { if (p.k === "pac") chip(tx("ПЕС", "PAC"), xr(p.t + 0.04), yT, true, "c"); }); }
    if (R.includes("noP")) note = [tx("няма P вълни", "no P waves") + (P.rh === "af" ? tx(" · RR абсолютно неравни", " · RR irregularly irregular") : ""), 1];
    if (R.includes("F")) { for (let t = P.fph % P.fper; t < 4; t += P.fper) if (t > 0.1) txt("F", xr(t + P.fper * 0.78), yP, false); note = [tx("F вълни ≈ ", "F waves ≈ ") + Math.round(60 / P.fper) + "/min · " + P.cond + ":1", 1]; }
    if (R.includes("junct")) { if (P.retro) ps.forEach(p => { if (p.k === "retro") txt("P'", xr(p.t + 0.03), y3 + mm(5.5), true); }); note = [P.retro ? tx("P' = ретроградна P след QRS", "P' = retrograde P after the QRS") : tx("няма P вълни", "no P waves"), 1]; }
    if (R.includes("spk")) { const sp = spikes(E).filter(t => t > 0.1 && t < 9.8); sp.forEach(t => txt("▼", xr(t), y3 - mm(13), true)); note = [tx("▼ спайк на пейсмейкъра", "▼ pacemaker spike"), 1]; }
    if (R.includes("vf")) note = [tx("хаотични вълни, няма P, QRS и T", "chaotic waves, no P, QRS or T"), 1];
    if (note) chip(note[0], mm(WMM - 2), y3 - mm(19), !!note[1], "r");
    c.restore();
  }

  const fmtAx = a => (a == null ? "—" : (a > 0 ? "+" : a < 0 ? "−" : "") + Math.abs(a) + "°");
  function msText(m) {
    const F = FLAG(m), b = (t, f) => (f ? `<b style="color:#A50D26">${t}${ARW(f)}</b>` : t);
    return [b(tx("ЧСС", "HR") + " " + (m.hr == null ? "—" : m.hr + "/min"), F.hr), b("PR " + (m.pr == null ? "—" : m.pr + " ms"), F.pr), b("QRS " + (m.qrs == null ? "—" : m.qrs + " ms"), F.qrs), b("QTc " + (m.qtc == null ? "—" : m.qtc + " ms"), F.qtc), b(tx("ос", "axis") + " " + fmtAx(m.axis), F.axis)].join(" · ");
  }


  function score() { const r = st.get("ecgr_res", {}) || {}; let ok = 0, n = 0; Object.keys(r).forEach(k => { n++; if (r[k] === 2) ok++; }); return { ok, n, r }; }

  function open(startNo) {
    ensureCss();
    let annOn = true, A = null, idx = Math.max(0, Math.min(CASES.length - 1, (startNo || st.get("ecgr_i", 1)) - 1)), zoom = false, S = null, answered = false;
    const prevFocus = document.activeElement, html = document.documentElement, prevOv = html.style.overflow;
    const ov = document.createElement("div"); ov.className = "ecgr-ovl";
    const dl = DX.map(d => `<option value="${esc(nm(d))}"></option>`).join("");
    ov.innerHTML = `<div class="ecgr-box" role="dialog" aria-modal="true" aria-labelledby="ecgrT" tabindex="-1">
      <div class="ecgr-hd"><h2 id="ecgrT">${tx("Чети ЕКГ", "Read the ECG")}</h2><span class="ecgr-no" aria-live="polite"></span>
        <button class="b ecgr-x" type="button" aria-label="${tx("Затвори", "Close")}">×</button></div>
      <div class="ecgr-paper"><canvas role="img"></canvas></div>
      <div class="ecgr-tools"><span class="ecgr-sc"></span><span class="sp"></span><button class="b ecgr-an" type="button" hidden></button><button class="b ecgr-zm" type="button"></button></div>
      <div class="ecgr-ans"><label for="ecgrIn">${tx("Какви патологични промени виждаш? Напиши диагнозата.", "What abnormalities do you see? Write the diagnosis.")}</label>
        <div class="ecgr-row"><input id="ecgrIn" list="ecgrDl" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="${tx("напр. предсърдно мъждене", "e.g. atrial fibrillation")}">
          <button class="b primary ecgr-ck" type="button">${tx("Провери", "Check")}</button><button class="b ecgr-sh" type="button">${tx("Покажи отговора", "Show answer")}</button></div>
        <datalist id="ecgrDl">${dl}</datalist></div>
      <div class="ecgr-res" hidden></div>
      <div class="ecgr-nav"><button class="b ecgr-pv" type="button">‹ ${tx("Предишна", "Previous")}</button><button class="b ecgr-nx" type="button">${tx("Следваща ЕКГ", "Next ECG")} ›</button><button class="b ecgr-rn" type="button">${tx("Случайна нерешена", "Random unsolved")}</button></div>
    </div>`;
    document.body.appendChild(ov); html.style.overflow = "hidden";
    const $ = q => ov.querySelector(q), box = $(".ecgr-box"), cv = $("canvas"), paper = $(".ecgr-paper"), inp = $("#ecgrIn"), res = $(".ecgr-res");
    const ppmFit = () => Math.max(1, (paper.clientWidth - 2) / WMM);
    const redraw = () => { if (!S) return; const f = ppmFit(); draw(cv, S, zoom ? Math.max(f, 3.8) : f, answered && annOn ? A : null); const an = $(".ecgr-an"); an.hidden = !answered; an.textContent = annOn ? tx("Скрий бележките", "Hide markings") : tx("Покажи бележките", "Show markings"); $(".ecgr-zm").textContent = zoom ? tx("Побери в екрана", "Fit to screen") : tx("Увеличи", "Zoom in"); $(".ecgr-zm").hidden = ppmFit() >= 3.6; };
    const upd = () => { const s = score(); $(".ecgr-sc").textContent = tx("Верни: ", "Correct: ") + s.ok + " / " + s.n + " " + tx("решени", "attempted") + " · " + CASES.length + " " + tx("ЕКГ общо", "ECGs in total"); };
    function load(i) {
      idx = (i + CASES.length) % CASES.length; st.set("ecgr_i", idx + 1); answered = false; A = null;
      S = signals(CASES[idx]);
      $(".ecgr-no").textContent = tx("ЕКГ № ", "ECG no. ") + (idx + 1) + " / " + CASES.length;
      cv.setAttribute("aria-label", tx("12-канална ЕКГ № ", "12-lead ECG no. ") + (idx + 1));
      inp.value = ""; inp.disabled = false; $(".ecgr-ck").disabled = false; $(".ecgr-sh").disabled = false; res.hidden = true; res.innerHTML = "";
      redraw(); upd(); paper.scrollLeft = 0; box.scrollTop = 0;
    }
    function reveal(grade_) {
      answered = true; const cs = CASES[idx], d = DXI[cs.dx], m = measure(S.E); A = { m, d }; annOn = true; redraw();
      const r = st.get("ecgr_res", {}) || {}; if (r[cs.no] == null || grade_ > r[cs.no]) r[cs.no] = grade_; st.set("ecgr_res", r);
      const V = grade_ === 2 ? ["ok", tx("Вярно!", "Correct!")] : grade_ === 1 ? ["half", tx("Почти — уточни диагнозата.", "Close — be more specific.")] : grade_ === 0 && inp.value.trim() ? ["no", tx("Не е вярно.", "Not correct.")] : ["no", tx("Отговор", "Answer")];
      res.innerHTML = `<div class="v ${V[0]}">${V[1]}</div><div><b>${esc(nm(d))}</b></div><div>${esc(isEN() ? d.c[1] : d.c[0])}</div><div class="ms">${tx("Измерено", "Measured")}: ${msText(m)} <span style="opacity:.8">(${tx("норма: ЧСС 60–100, PR 120–200, QRS < 120, QTc < 460 ms, ос −30…+90°", "normal: HR 60–100, PR 120–200, QRS < 120, QTc < 460 ms, axis −30…+90°")})</span></div>`;
      res.hidden = false; inp.disabled = true; $(".ecgr-ck").disabled = true; $(".ecgr-sh").disabled = true; upd();
      try { res.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) { /* */ }
      setTimeout(() => { try { $(".ecgr-nx").focus({ preventScroll: true }); } catch (e) { /* */ } }, 50);
    }
    const check = () => { if (answered) return; if (!inp.value.trim()) { inp.focus(); return; } reveal(grade(CASES[idx].dx, inp.value)); };
    $(".ecgr-ck").onclick = check;
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); check(); } });
    $(".ecgr-sh").onclick = () => { if (!answered) reveal(0); };
    $(".ecgr-nx").onclick = () => load(idx + 1);
    $(".ecgr-pv").onclick = () => load(idx - 1);
    $(".ecgr-rn").onclick = () => { const r = st.get("ecgr_res", {}) || {}, un = CASES.filter(c => r[c.no] !== 2 && c.no !== idx + 1); load(un.length ? un[Math.floor(Math.random() * un.length)].no - 1 : Math.floor(Math.random() * CASES.length)); };
    $(".ecgr-zm").onclick = () => { zoom = !zoom; redraw(); };
    $(".ecgr-an").onclick = () => { annOn = !annOn; redraw(); };
    let rt = 0; const onRs = () => { clearTimeout(rt); rt = setTimeout(redraw, 120); }; addEventListener("resize", onRs);
    const close = () => { removeEventListener("resize", onRs); document.removeEventListener("keydown", onKey, true); ov.remove(); html.style.overflow = prevOv; refreshEntry(); try { prevFocus && prevFocus.focus({ preventScroll: true }); } catch (e) { /* */ } };
    const onKey = e => { if (e.key === "Escape") { e.preventDefault(); close(); } };
    document.addEventListener("keydown", onKey, true);
    $(".ecgr-x").onclick = close;
    ov.addEventListener("click", e => { if (e.target === ov) close(); });
    load(idx); box.focus({ preventScroll: true });
    return { close, load: i => load(i - 1) };
  }

  function entryHTML() {
    const s = score();
    return `<div class="ecgr-tx"><h3>${tx("Чети ЕКГ", "Read the ECG")}</h3><p>${tx(CASES.length + " генерирани 12-канални ЕКГ. Открий патологичните промени и напиши диагнозата.", CASES.length + " generated 12-lead ECGs. Find the abnormalities and write the diagnosis.")}</p>
      <p class="ecgr-pr" style="margin-top:4px;font-variant-numeric:tabular-nums">${tx("Решени", "Attempted")}: ${s.n} / ${CASES.length} · ${tx("верни", "correct")}: ${s.ok}</p></div>
      <button class="b primary ecgr-go" type="button">${tx("Чети ЕКГ", "Read ECG")}</button>`;
  }
  function refreshEntry() { document.querySelectorAll(".ecgr-entry").forEach(c => { c.innerHTML = entryHTML(); c.querySelector(".ecgr-go").onclick = () => open(); }); }
  function addEntry(main) {
    if (!main || main.querySelector(".ecgr-entry")) return;
    ensureCss(); const c = document.createElement("div"); c.className = "card ecgr-entry"; main.prepend(c); refreshEntry();
  }
  // бутонът се добавя над теста на темата ЕКГ
  if (typeof window.testCard === "function" && !window.testCard.__ecgr) {
    const o = window.testCard; window.testCard = function (main, key) { const r = o.apply(this, arguments); if (key === "ecg") try { addEntry(main); } catch (e) { console.error(e); } return r; }; window.testCard.__ecgr = 1;
  }
  // ако темата вече е отворена
  const tp = document.getElementById("tab_tst"); if (tp && typeof curView !== "undefined" && curView === "ecg") addEntry(tp);
  window.ECGR.open = open;
})();
