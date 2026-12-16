/* ===== frogprep-ui: картата „Опит с жабешки препарат“ =====
   Добавя макро-опита към ap (праг и степенуване), channels (четири канала в една верига),
   synapse (нервно-мускулно предаване) и skeletal (сумация и тетанус),
   без да пипа старите изгледи. Моделът е в frogprep.js, 3D-то — в frogprep-3d.js.
   Опитът е класическият практикум: препарат от Rana, стимулатор, кимограф. */
(function () {
  "use strict";
  if (typeof VIEWS === "undefined") return;
  const EN = (bg, en) => { try { if (en) (window.__EN = window.__EN || {})[bg] = en; } catch (e) { } return typeof window.T === "function" ? window.T(bg) : bg; };
  const el = (t, a, h) => { const e = document.createElement(t); if (a) e.className = a; if (h != null) e.innerHTML = h; return e; };
  const fx = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : "—").replace("-", "−").replace(".", ",");

  const SITES = [
    ["far", EN("Нерв, далечен електрод", "Nerve, far electrode"), EN("40 mm от мускула", "40 mm from the muscle")],
    ["near", EN("Нерв, до коляното", "Nerve, at the knee"), EN("10 mm от мускула", "10 mm from the muscle")],
    ["musc", EN("Направо върху мускула", "Directly on the muscle"), EN("заобикаля нерва", "bypasses the nerve")]
  ];
  const DRUGS = [
    ["ringer", EN("Разтвор на Рингер", "Ringer's solution"), EN("контрола", "control")],
    ["lido", EN("Лидокаин върху нерва", "Lidocaine on the nerve"), EN("блок на Na⁺ каналите", "Na⁺ channel block")],
    ["curare", EN("Кураре", "Curare"), EN("блок на н-ACh рецепторите", "nicotinic ACh receptor block")],
    ["curneo", EN("Кураре + неостигмин", "Curare + neostigmine"), EN("снема блока", "reverses the block")],
    ["neo", EN("Неостигмин", "Neostigmine"), EN("блок на ацетилхолинестеразата", "acetylcholinesterase block")],
    ["lowca", EN("Малко Ca²⁺, много Mg²⁺", "Low Ca²⁺, high Mg²⁺"), EN("по-малко освободени везикули", "fewer vesicles released")],
    ["dant", EN("Дантролен", "Dantrolene"), EN("блок на рианодиновия рецептор", "ryanodine receptor block")],
    ["ttx", EN("Тетродотоксин", "Tetrodotoxin"), EN("блок на Na⁺ каналите на нерва и мускула", "Na⁺ channel block in nerve and muscle")]
  ];
  /* за всяка тема: кои вещества се показват (≤5), с какво започва опитът и на какво да гледаш */
  const TOPIC = {
    ap: { drugs: ["ringer", "lido", "ttx", "curare", "dant"],
      lead: EN("Гледай прага и степенуването: един аксон отговаря по закона „всичко или нищо“, но нервът е сноп от влакна с различен праг, затова съкращението расте със силата на стимула до максималния.",
        "Watch threshold and grading: a single axon obeys the all-or-none law, but the nerve is a bundle of fibres with different thresholds, so the twitch grows with stimulus strength up to the maximal one.") },
    channels: { drugs: ["ringer", "ttx", "lowca", "curare", "dant"],
      lead: EN("Четири канала в една верига: потенциалзависимият Na⁺ канал (тетродотоксин), пресинаптичният Ca²⁺ канал (малко Ca²⁺, много Mg²⁺), никотиновият рецептор (кураре) и рианодиновият рецептор (дантролен). Спри всеки поотделно и виж докъде стига сигналът.",
        "Four channels in one chain: the voltage-gated Na⁺ channel (tetrodotoxin), the presynaptic Ca²⁺ channel (low Ca²⁺, high Mg²⁺), the nicotinic receptor (curare) and the ryanodine receptor (dantrolene). Block each in turn and see how far the signal gets.") },
    synapse: { drugs: ["ringer", "curare", "curneo", "neo", "lowca"],
      lead: EN("Гледай потенциала на крайната пластинка: нормално е два пъти над прага (фактор на сигурност), затова всеки нервен импулс дава мускулен. Веществата го свалят под прага или го задържат твърде дълго.",
        "Watch the endplate potential: normally it is twice the threshold (the safety factor), so every nerve impulse gives a muscle one. The drugs push it below threshold or keep it up for too long.") },
    skeletal: { drugs: ["ringer", "curare", "dant", "lowca"], f: 20,
      lead: EN("Гледай честотата: под 10 Hz мускулът се отпуска напълно между стимулите, над 15 Hz съкращенията се сумират в назъбен тетанус, а над 50 Hz кривата се изглажда. Силата расте, защото Ca²⁺ не успява да се върне в ретикулума.",
        "Watch the frequency: below 10 Hz the muscle relaxes fully between stimuli, above 15 Hz the twitches summate into incomplete tetanus, and above 50 Hz the trace becomes smooth. Force rises because Ca²⁺ cannot return to the reticulum in time.") }
  };
  const BLOCK = {
    1: [EN("Стимулът е подпрагов", "The stimulus is subthreshold"), EN("Нервът не се възбужда: нито едно влакно не достига прага.", "The nerve is not excited: no fibre reaches threshold.")],
    2: [EN("Проводимостта е спряна", "Conduction is stopped"), EN("Лидокаинът блокира Na⁺ каналите в участъка под електрода — импулсът тръгва, но не стига до мускула. Директното дразнене на мускула още дава съкращение.", "Lidocaine blocks the Na⁺ channels under the electrode — the impulse starts but never reaches the muscle. Direct muscle stimulation still contracts.")],
    3: [EN("Предаването в синапса е спряно", "Transmission at the synapse is blocked"), EN("Потенциалът на крайната пластинка остава под прага, затова мускулното влакно не дава потенциал на действие.", "The endplate potential stays below threshold, so the muscle fibre fires no action potential.")],
    4: [EN("Свързването възбуждане–съкращение е нарушено", "Excitation–contraction coupling is impaired"), EN("Мускулният потенциал на действие е нормален, но от саркоплазмения ретикулум излиза малко Ca²⁺.", "The muscle action potential is normal, but little Ca²⁺ leaves the sarcoplasmic reticulum.")],
    6: [EN("Няма потенциал на действие", "No action potential"), EN("Тетродотоксинът запушва потенциалзависимите Na⁺ канали и на нерва, и на мускулното влакно. Затова не помага и директното дразнене на мускула — за разлика от лидокаина върху нерва и от курарето.", "Tetrodotoxin plugs the voltage-gated Na⁺ channels of both the nerve and the muscle fibre. So even direct muscle stimulation fails — unlike lidocaine on the nerve or curare.")],
    5: [EN("Деполяризационен блок", "Depolarising block"), EN("Натрупаният ацетилхолин държи крайната пластинка деполяризирана и Na⁺ каналите остават инактивирани.", "Accumulated acetylcholine keeps the endplate depolarised and the Na⁺ channels inactivated.")]
  };
  // надписи вътре в 3D сцената (frogprep-3d.js ги чете през T())
  ["електроди|electrodes", "електрод|electrode", "кимограф|kymograph"].forEach(x => { const [bg, en] = x.split("|"); EN(bg, en); });
  const MODE = [EN("покой", "at rest"), EN("единични съкращения", "single twitches"), EN("назъбен тетанус", "incomplete tetanus"), EN("гладък тетанус", "smooth tetanus")];

  function card(body, id) {
    const M = window.__M && window.__M.frogprep; if (!M) return;
    const cfg = TOPIC[id] || TOPIC.ap, list = DRUGS.filter(x => cfg.drugs.indexOf(x[0]) >= 0).sort((a, b) => cfg.drugs.indexOf(a[0]) - cfg.drugs.indexOf(b[0]));
    const c = el("div", "card"); c.style.marginTop = "14px"; body.appendChild(c);
    c.appendChild(el("h3", null, EN("Опит с жабешки препарат", "Frog nerve–muscle preparation")));
    const p = el("p", "small", EN(
      "Класическият препарат: бедрената кост е захваната в щипка, освободеният <i>n. ischiadicus</i> лежи върху два платинени електрода, а ахилесовото сухожилие е вързано с конец за записващ лост над кимографа. Дразниш нерва и проследяваш цялата верига — стимул → нервен импулс → синапс → мускулен потенциал на действие → Ca²⁺ → съкращение. Всяко вещество прекъсва веригата на различно място.",
      "The classic preparation: the femur is held in a clamp, the dissected <i>sciatic nerve</i> rests on two platinum electrodes, and the Achilles tendon is tied by a thread to a writing lever over the kymograph. Stimulate the nerve and follow the whole chain — stimulus → nerve impulse → synapse → muscle action potential → Ca²⁺ → contraction. Each substance interrupts the chain at a different point."));
    p.style.cssText = "margin:0 0 6px;color:var(--muted);max-width:80ch"; c.appendChild(p);
    const lead = el("p", "small", cfg.lead); lead.style.cssText = "margin:0 0 10px;max-width:80ch"; c.appendChild(lead);

    const w3 = el("div"); w3.id = "frog3d_" + Math.random().toString(36).slice(2, 7);
    w3.style.cssText = "position:relative;width:100%;height:440px;border-radius:10px;overflow:hidden;background:radial-gradient(ellipse at center,#20232b,#111318)";
    c.appendChild(w3);

    /* --- управление --- */
    const row = (lab) => { const d = el("div"); d.style.marginTop = "10px"; if (lab) { const h = el("div", "small", lab); h.style.cssText = "color:var(--muted);margin-bottom:4px"; d.appendChild(h); } c.appendChild(d); return d; };
    const p0 = M.params0(); const P = Object.assign({}, p0); if (cfg.f) P.f = cfg.f; let S = M.init(P);
    const sSite = row(EN("Къде дразним", "Where we stimulate")); const tgS = el("div", "toggle"); sSite.appendChild(tgS);
    SITES.forEach(([k, lab, hint], i) => { const b = el("button", "b" + (i ? "" : " primary"), lab); b.title = hint;
      b.onclick = () => { P.site = i; S = M.init(P); tgS.querySelectorAll("button").forEach((x, j) => x.classList.toggle("primary", j === i)); upd(); }; tgS.appendChild(b); });
    const sDrug = row(EN("Разтвор или вещество", "Solution or drug")); const tgD = el("div", "toggle"); sDrug.appendChild(tgD);
    list.forEach(([k, lab, hint], i) => { const b = el("button", "b" + (i ? "" : " primary"), lab); b.title = hint;
      b.onclick = () => { P.drug = M.DRUG[k]; S = M.init(P); tgD.querySelectorAll("button").forEach((x, j) => x.classList.toggle("primary", j === i)); upd(); }; tgD.appendChild(b); });

    const ctr = row();
    const slV = window.slider(ctr, { label: EN("Сила на стимула", "Stimulus strength"), min: 0, max: 3, step: 0.05, value: P.V, d: 2, unit: "V",
      hint: EN("Праг ≈ 0,25 V · максимален ≈ 1,0 V · мускулът сам — над 1,5 V", "Threshold ≈ 0.25 V · maximal ≈ 1.0 V · the muscle itself — above 1.5 V") }, () => { P.V = slV.get(); upd(); });
    const slF = window.slider(ctr, { label: EN("Честота на дразнене", "Stimulation frequency"), min: 0.5, max: 80, step: 0.5, value: P.f, d: 1, unit: "Hz",
      hint: EN("Единични до 10 Hz · назъбен тетанус 15–40 Hz · гладък над 50 Hz", "Single twitches up to 10 Hz · incomplete tetanus 15–40 Hz · smooth above 50 Hz") }, () => { P.f = slF.get(); upd(); });
    const slT = window.slider(ctr, { label: EN("Температура на разтвора", "Bath temperature"), min: 2, max: 32, step: 1, value: P.T, d: 0, unit: "°C",
      hint: EN("Жабата е студенокръвна: 20 °C е нормата за препарата", "The frog is cold-blooded: 20 °C is the standard for the preparation") }, () => { P.T = slT.get(); upd(); });
    let speed = 0.2;
    const slS = window.slider(ctr, { label: EN("Ход на времето", "Time scale"), min: 0.02, max: 1, step: 0.01, value: speed, d: 2, unit: "×",
      hint: EN("Истинското съкращение трае 0,1 s · при 0,02× виждаш и пътя на импулса по нерва", "A real twitch lasts 0.1 s · at 0.02× you also see the impulse travel along the nerve") }, () => { speed = slS.get(); });
    window.__frogSpeed = () => speed;

    const stats = el("div", "stats"); stats.style.marginTop = "10px"; c.appendChild(stats);
    const cvT = el("canvas"); cvT.style.cssText = "width:100%;height:150px;margin-top:10px;border-radius:10px;display:block;background:#1a1c21";
    c.appendChild(cvT);
    const note = el("div", "note"); note.style.marginTop = "10px"; c.appendChild(note);

    /* --- запис за 2D кривата (моделно време) --- */
    const REC = []; const RECT = 1.6;                 // s моделно време в прозореца
    const D = () => Object.assign({}, S, M.derived(S, P), { p: P });

    function upd() {
      const d = M.derived(S, P);
      const b = S.block | 0, info = BLOCK[b];
      stats.innerHTML = [
        [EN("Латентен период", "Latent period"), fx(d.lat_ms, 1) + " ms"],
        [EN("Скорост на провеждане", "Conduction velocity"), fx(d.cv, 1) + " m/s"],
        [EN("Крайна пластинка", "Endplate potential"), fx(S.epp, 0) + " mV", S.epp < d.thr ? "var(--err)" : null],
        [EN("Връх на силата", "Peak force"), fx(d.pk_pct, 0) + " % P₀"],
        [EN("Отговор", "Response"), MODE[d.mode], d.mode === 0 ? "var(--err)" : null]
      ].map(x => `<div class="stat"><div class="k">${x[0]}</div><div class="v" style="font-size:16px">${x[2] ? `<span style="color:${x[2]}">${x[1]}</span>` : x[1]}</div></div>`).join("");
      let n;
      if (info) n = `<b>${info[0]}.</b> ${info[1]}`;
      else n = EN(
        `Стимул <b>${fx(P.V, 2)} V</b> на <b>${fx(P.f, 1)} Hz</b> при <b>${fx(P.T, 0)} °C</b>: импулсът стига до мускула за <b>${fx(d.lat_ms, 1)} ms</b> и дава <b>${MODE[d.mode]}</b> с връх <b>${fx(d.pk_pct, 0)} %</b> от максималната тетанична сила.`,
        `A <b>${fx(P.V, 2)} V</b> stimulus at <b>${fx(P.f, 1)} Hz</b> and <b>${fx(P.T, 0)} °C</b>: the impulse reaches the muscle in <b>${fx(d.lat_ms, 1)} ms</b> and gives <b>${MODE[d.mode]}</b> peaking at <b>${fx(d.pk_pct, 0)} %</b> of maximal tetanic force.`);
      if (P.drug === 2 && P.site === 2) n += " " + EN("Това е опитът на Клод Бернар: курарето спира предаването в синапса, но самият мускул остава възбудим.", "This is Claude Bernard's experiment: curare stops transmission at the synapse, but the muscle itself stays excitable.");
      note.innerHTML = n; if (window.linkTerms) window.linkTerms(note);
    }
    upd();

    /* --- 2D крива: сила във времето с отметки на стимулите --- */
    function trace() {
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = cvT.clientWidth || 600, H = 150;
      if (cvT.width !== W * dpr) { cvT.width = W * dpr; cvT.height = H * dpr; }
      const x = cvT.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = "#1a1c21"; x.fillRect(0, 0, W, H);
      const t1 = S.t, t0 = t1 - RECT, px = t => (t - t0) / RECT * (W - 44) + 38, py = v => H - 22 - v * (H - 40);
      x.strokeStyle = "rgba(255,255,255,.14)"; x.lineWidth = 1;
      x.beginPath(); x.moveTo(38, py(0)); x.lineTo(W - 6, py(0)); x.stroke();
      x.fillStyle = "rgba(255,255,255,.5)"; x.font = "11px Commissioner,sans-serif";
      x.fillText("100 %", 2, py(1) + 4); x.fillText("0", 26, py(0) + 4);
      x.fillText(fx(RECT * 1000, 0) + " ms", W - 60, H - 5);
      x.strokeStyle = "#f76707"; x.lineWidth = 1;
      REC.forEach(r => { if (r[2] && r[0] >= t0) { x.beginPath(); x.moveTo(px(r[0]), py(0) + 6); x.lineTo(px(r[0]), py(0) - 6); x.stroke(); } });
      x.strokeStyle = "#e03131"; x.lineWidth = 2; x.beginPath();
      let first = 1;
      REC.forEach(r => { if (r[0] < t0) return; const X = px(r[0]), Y = py(r[1]); if (first) { x.moveTo(X, Y); first = 0; } else x.lineTo(X, Y); });
      x.stroke();
    }

    /* --- интегриране --- */
    let raf = 0, nf = 0, last = performance.now(), lastEv = S.ev;
    (function loop(now) {
      raf = requestAnimationFrame(loop);
      const dtr = Math.min(0.05, (now - last) / 1000); last = now;
      if (!c.isConnected) return;
      S = M.step(S, P, dtr * speed);
      REC.push([S.t, S.F, S.ev !== lastEv]); lastEv = S.ev;
      while (REC.length && REC[0][0] < S.t - RECT * 1.1) REC.shift();
      trace(); if (++nf % 12 === 0) upd();
    })(performance.now());
    (window.__cleanups = window.__cleanups || []).push(() => cancelAnimationFrame(raf));

    window.__frogState = D;   // за проверка от браузърните тестове
    if (window.FROG3D) (window.__cleanups = window.__cleanups || []).push(window.FROG3D.mount("#" + w3.id, D));
  }

  function wrap(id) {
    const orig = VIEWS[id]; if (typeof orig !== "function" || orig.__frog) return;
    const w = function (body) { const r = orig.call(this, body); try { card(body, id); } catch (e) { console.error("frogprep", e); } return r; };
    w.__frog = 1; VIEWS[id] = w;
  }
  ["ap", "channels", "synapse", "skeletal"].forEach(wrap);
})();
