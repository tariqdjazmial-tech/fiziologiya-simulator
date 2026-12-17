/* ===== spinalfrog-ui: картата „Опит със спинална жаба“ =====
   Добавя макро-опита към chemsyn (ВПСП, ТПСП, времева и пространствена сумация, задържане и стрихнин),
   без да пипа стария изглед. Моделът е в spinalfrog.js, 3D-то — в spinalfrog-3d.js.
   Опитът е класическият практикум: жаба с разрушен главен мозък, електростимулация на кожата, рефлексно време. */
(function () {
  "use strict";
  if (typeof VIEWS === "undefined") return;
  const EN = (bg, en) => { try { if (en) (window.__EN = window.__EN || {})[bg] = en; } catch (e) { } return typeof window.T === "function" ? window.T(bg) : bg; };
  const el = (t, a, h) => { const e = document.createElement(t); if (a) e.className = a; if (h != null) e.innerHTML = h; return e; };
  const fx = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : "—").replace("-", "−").replace(".", ",");

  const SITES = [
    [EN("Една точка", "One point"), EN("пръстите на десния крак", "the toes of the right leg")],
    [EN("Две точки", "Two points"), EN("пръстите и подбедрицата едновременно", "the toes and the shank together")]
  ];
  const DRUGS = [
    ["ringer", EN("Контрола", "Control"), EN("спинална жаба, без вещества", "spinal frog, no drugs")],
    ["strych", EN("Стрихнин", "Strychnine"), EN("блок на глициновите рецептори", "glycine receptor block")],
    ["mg", EN("Магнезиев сулфат", "Magnesium sulphate"), EN("по-малко Ca²⁺ в окончанията, по-малко медиатор", "less Ca²⁺ in the terminals, less transmitter")],
    ["procaine", EN("Прокаин върху нерва", "Procaine on the nerve"), EN("блок на провеждането в n. ischiadicus", "conduction block in the sciatic nerve")],
    ["pithed", EN("Разрушен гръбначен мозък", "Spinal cord destroyed"), EN("сонда в гръбначния канал", "a probe down the spinal canal")]
  ];
  const TOPIC = {
    chemsyn: { drugs: ["ringer", "strych", "mg", "procaine", "pithed"],
      lead: EN("Гледай сумацията: един импулс дава подпрагов ВПСП, но няколко един след друг се наслагват (времева сумация), а залповете от две точки по кожата се събират в едни и същи мотоневрони (пространствена сумация). В същото време мотоневронът на екстензорите получава ТПСП — реципрочно задържане чрез глицин. Стрихнинът блокира глициновия рецептор и задържането изчезва.",
        "Watch summation: one pulse gives a subthreshold EPSP, but several in a row add up (temporal summation), and volleys from two skin points converge on the same motoneurons (spatial summation). Meanwhile the extensor motoneuron receives an IPSP — reciprocal inhibition through glycine. Strychnine blocks the glycine receptor and the inhibition disappears.") }
  };
  const EXT = [EN("няма", "none"), EN("местен", "local"), EN("двата задни крака", "both hind legs"),
    EN("всички крайници", "all four limbs"), EN("общ гърч", "generalised spasm")];
  // надписи вътре в 3D сцената (spinalfrog-3d.js ги чете през T())
  ["гръбначен мозък|spinal cord", "прокаин върху нерва|procaine on the nerve", "сонда|probe", "екстензорен гърч|extensor spasm", "електроди|electrodes"].forEach(x => { const [bg, en] = x.split("|"); EN(bg, en); });
  const TX = {
    flex: EN("флексорен мотоневрон", "flexor motoneuron"), extn: EN("екстензорен мотоневрон", "extensor motoneuron"),
    flexS: EN("флексорен МН", "flexor MN"), extnS: EN("екстензорен МН", "extensor MN"),
    thr: EN("праг −55 mV", "threshold −55 mV"), move: EN("движение на крака", "leg movement"), stim: EN("стимули", "stimuli")
  };

  function card(body, id) {
    const M = window.__M && window.__M.spinalfrog; if (!M) return;
    const K = M.K, cfg = TOPIC[id] || TOPIC.chemsyn, list = cfg.drugs.map(k => DRUGS.find(x => x[0] === k)).filter(Boolean);
    const c = el("div", "card"); c.style.marginTop = "14px"; body.appendChild(c);
    if (window.S1VIEW) window.S1VIEW.attach(body, id, c, EN("синапс", "synapse"));
    c.appendChild(el("h3", null, EN("Опит със спинална жаба", "Spinal frog experiment")));
    const p = el("p", "small", EN(
      "Жаба с разрушен главен мозък (спинална жаба) лежи върху препаровъчна дъска. Две щипки върху кожата на дясното стъпало подават серия електрически импулси. Гръбначният мозък сам затваря рефлексната дъга — кожни рецептори → аферентни влакна → интерневрони → мотоневрони → флексори — и кракът се отдръпва. Светенето над гърба показва колко близо до прага е сборният ВПСП в мотоневроните.",
      "A frog with its brain destroyed (a spinal frog) lies on a dissection board. Two clips on the skin of the right foot deliver a train of electrical pulses. The spinal cord closes the reflex arc on its own — skin receptors → afferent fibres → interneurons → motoneurons → flexors — and the leg is withdrawn. The glow over the back shows how close the summed EPSP in the motoneurons is to threshold."));
    p.style.cssText = "margin:0 0 6px;color:var(--muted);max-width:80ch"; c.appendChild(p);
    const lead = el("p", "small", cfg.lead); lead.style.cssText = "margin:0 0 10px;max-width:80ch"; c.appendChild(lead);

    const w3 = el("div"); w3.id = "sfrog3d_" + Math.random().toString(36).slice(2, 7);
    w3.style.cssText = "position:relative;width:100%;height:min(440px,62vh);border-radius:10px;overflow:hidden;background:radial-gradient(ellipse at center,#20232b,#111318)";
    c.appendChild(w3);

    /* --- управление --- */
    const row = (lab) => { const d = el("div"); d.style.marginTop = "10px"; if (lab) { const h = el("div", "small", lab); h.style.cssText = "color:var(--muted);margin-bottom:4px"; d.appendChild(h); } c.appendChild(d); return d; };
    const P = M.params0(); let S = M.init(P);
    const REC = [], RECT = 3.0; let phF = 0, phE = 0;
    const reset = () => { S = M.init(P); REC.length = 0; phF = phE = 0; upd(); };
    const sSite = row(EN("Къде дразним кожата", "Where we stimulate the skin")); const tgS = el("div", "toggle"); sSite.appendChild(tgS);
    SITES.forEach(([lab, hint], i) => { const b = el("button", "b" + (i ? "" : " primary"), lab); b.title = hint;
      b.onclick = () => { P.site = i; tgS.querySelectorAll("button").forEach((x, j) => x.classList.toggle("primary", j === i)); reset(); }; tgS.appendChild(b); });
    const sDrug = row(EN("Вмешателство", "Intervention")); const tgD = el("div", "toggle"); sDrug.appendChild(tgD);
    list.forEach(([k, lab, hint], i) => { const b = el("button", "b" + (i ? "" : " primary"), lab); b.title = hint;
      b.onclick = () => { P.drug = M.DRUG[k]; tgD.querySelectorAll("button").forEach((x, j) => x.classList.toggle("primary", j === i)); reset(); }; tgD.appendChild(b); });

    const ctr = row();
    const slV = window.slider(ctr, { label: EN("Сила на стимула", "Stimulus strength"), min: 0, max: 3, step: 0.05, value: P.V, d: 2, unit: "V",
      hint: EN("Праг на кожните рецептори ≈ 0,3 V · всички аференти ≈ 2,0 V", "Skin receptor threshold ≈ 0.3 V · all afferents ≈ 2.0 V") }, () => { P.V = slV.get(); reset(); });
    const slF = window.slider(ctr, { label: EN("Честота на импулсите", "Pulse frequency"), min: 1, max: 50, step: 1, value: P.f, d: 0, unit: "Hz",
      hint: EN("Под ≈3 Hz всеки ВПСП затихва преди следващия · над 10 Hz се наслагват", "Below ≈3 Hz each EPSP dies away before the next · above 10 Hz they add up") }, () => { P.f = slF.get(); reset(); });
    const slN = window.slider(ctr, { label: EN("Брой импулси в серията", "Pulses in the train"), min: 1, max: 30, step: 1, value: P.n, d: 0, unit: "",
      hint: EN("1 = единичен стимул · серията се повтаря през няколко секунди", "1 = a single stimulus · the train repeats every few seconds") }, () => { P.n = slN.get(); reset(); });

    const stats = el("div", "stats"); stats.style.marginTop = "10px"; c.appendChild(stats);
    const cvT = el("canvas"); cvT.style.cssText = "width:100%;height:200px;margin-top:10px;border-radius:10px;display:block;background:#1a1c21";
    c.appendChild(cvT);
    const note = el("div", "note"); note.style.marginTop = "10px"; c.appendChild(note);

    const D = () => Object.assign({}, S, M.derived(S, P), { p: P });

    function upd() {
      const d = M.derived(S, P), dr = P.drug | 0, ext = S.ext | 0;
      const pk = Math.min(K.gE * S.cPk, 34), ip = dr === M.DRUG.strych ? 0 : -(K.Vrest - K.Eipsp) * (1 - Math.exp(-K.kI * S.cPk));
      stats.innerHTML = [
        [EN("Рефлексно време", "Reflex time"), Number.isFinite(S.rt) ? fx(S.rt, 0) + " ms" : "—"],
        [EN("Импулси до прага", "Pulses to threshold"), S.nThr ? String(S.nThr) : "—"],
        [EN("Връх на ВПСП", "Peak EPSP"), "+" + fx(pk, 0) + " mV", pk < 15 ? "var(--err)" : null],
        [EN("ТПСП на екстензора", "Extensor IPSP"), fx(ip, 1) + " mV"],
        [EN("Отговор", "Response"), EXT[ext], ext === 0 ? "var(--err)" : null]
      ].map(x => `<div class="stat"><div class="k">${x[0]}</div><div class="v" style="font-size:16px">${x[2] ? `<span style="color:${x[2]}">${x[1]}</span>` : x[1]}</div></div>`).join("");
      let n;
      if (dr === M.DRUG.pithed) n = EN(
        "<b>Гръбначният мозък е разрушен.</b> Рефлексната дъга е прекъсната в центъра си и никой стимул не дава отговор, макар нервът и мускулите да са здрави: директното дразнене на <i>n. ischiadicus</i> още дава съкращение.",
        "<b>The spinal cord is destroyed.</b> The reflex arc is interrupted at its centre and no stimulus gives a response, although the nerve and muscles are intact: direct stimulation of the <i>sciatic nerve</i> still gives a contraction.");
      else if (dr === M.DRUG.procaine) n = EN(
        "<b>Прокаинът блокира Na⁺ каналите на <i>n. ischiadicus</i>.</b> Залпът от кожата спира в бедрото и не стига до гръбначния мозък — прекъснато е аферентното звено на дъгата. Тънките сетивни влакна отпадат преди двигателните.",
        "<b>Procaine blocks the Na⁺ channels of the <i>sciatic nerve</i>.</b> The volley from the skin stops in the thigh and never reaches the spinal cord — the afferent limb of the arc is interrupted. The thin sensory fibres fail before the motor ones.");
      else if (d.a <= 0) n = EN(
        "<b>Стимулът е под прага на кожните рецептори.</b> Няма аферентен залп и няма ВПСП, колкото и импулси да подадеш.",
        "<b>The stimulus is below the threshold of the skin receptors.</b> There is no afferent volley and no EPSP, however many pulses you deliver.");
      else if (dr === M.DRUG.strych) n = ext === 4 ? EN(
        `<b>Стрихнинът блокира глициновите рецептори.</b> Задържащите интерневрони вече не спират нито антагонистите, нито разпространението на възбуждането. Стимул от <b>${fx(P.V, 2)} V</b> възбужда всички мотоневрони едновременно; екстензорите са по-силни и жабата се изпъва в гърч, който продължава дълго след стимула. ТПСП на екстензора липсва.`,
        `<b>Strychnine blocks the glycine receptors.</b> The inhibitory interneurons no longer restrain the antagonists or the spread of excitation. A <b>${fx(P.V, 2)} V</b> stimulus excites all motoneurons at once; the extensors are stronger and the frog stiffens in a spasm that long outlasts the stimulus. The extensor IPSP is gone.`)
        : EN("<b>Стрихнинът блокира глициновите рецептори</b>, но този стимул е твърде слаб дори без задържане. Увеличи малко силата.", "<b>Strychnine blocks the glycine receptors</b>, but this stimulus is too weak even without inhibition. Raise the strength a little.");
      else {
        const mg = dr === M.DRUG.mg ? EN("<b>Магнезиевият сулфат</b> намалява влизането на Ca²⁺ в пресинаптичните окончания: освобождава се по-малко медиатор и всеки ВПСП е около 35 % от нормалния. ", "<b>Magnesium sulphate</b> reduces Ca²⁺ entry into the presynaptic terminals: less transmitter is released and each EPSP is about 35 % of normal. ") : "";
        if (ext === 0) n = mg + EN(
          `<b>Подпрагово.</b> Сборният ВПСП стига <b>+${fx(pk, 0)} mV</b> при нужни 15 mV до прага (−55 mV), затова мотоневроните не дават потенциал на действие. Увеличи честотата, броя на импулсите или силата — или дразни в две точки.`,
          `<b>Subthreshold.</b> The summed EPSP reaches <b>+${fx(pk, 0)} mV</b> where 15 mV are needed to reach threshold (−55 mV), so the motoneurons fire no action potential. Raise the frequency, the number of pulses or the strength — or stimulate at two points.`);
        else {
          n = mg + EN(
            `<b>Рефлекс след ${S.nThr || 1} ${(S.nThr || 1) === 1 ? "импулс" : "импулса"}, рефлексно време ${fx(S.rt, 0)} ms.</b> ВПСП се сумират до прага и флексорите отдръпват крака, а мотоневронът на екстензорите е хиперполяризиран с <b>${fx(ip, 1)} mV</b> (ТПСП, реципрочно задържане). По-силен стимул скъсява рефлексното време.`,
            `<b>Reflex after ${S.nThr || 1} ${(S.nThr || 1) === 1 ? "pulse" : "pulses"}, reflex time ${fx(S.rt, 0)} ms.</b> The EPSPs summate to threshold and the flexors withdraw the leg, while the extensor motoneuron is hyperpolarised by <b>${fx(ip, 1)} mV</b> (IPSP, reciprocal inhibition). A stronger stimulus shortens the reflex time.`);
          if (ext === 2) n += " " + EN("Възбуждането се разпространява и към срещуположната страна (ирадиация): раздвижва се и левият крак.", "The excitation also spreads to the opposite side (irradiation): the left leg moves too.");
          if (ext === 3) n += " " + EN("Възбуждането обхваща и двата задни, и предните крайници: колкото по-силен и чест е стимулът, толкова повече двигателни ядра се включват (ирадиация).", "The excitation now involves both hind limbs and the forelimbs: the stronger and faster the stimulus, the more motor nuclei are recruited (irradiation).");
        }
      }
      note.innerHTML = n; if (window.linkTerms) window.linkTerms(note);
    }
    upd();

    /* --- 2D крива: мембранен потенциал на двата мотоневрона, стимули и движение --- */
    function trace() {
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = cvT.clientWidth || 600, H = 200;
      if (cvT.width !== W * dpr) { cvT.width = W * dpr; cvT.height = H * dpr; }
      const x = cvT.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = "#1a1c21"; x.fillRect(0, 0, W, H);
      const t1 = S.t, t0 = t1 - RECT, L = 42, px = t => (t - t0) / RECT * (W - L - 8) + L;
      const yT = 20, yB = 138, py = v => yB - (v + 85) / 125 * (yB - yT);            // −85 … +40 mV
      x.font = "11px Commissioner,sans-serif"; x.lineWidth = 1;
      x.strokeStyle = "rgba(255,255,255,.12)"; x.fillStyle = "rgba(255,255,255,.55)";
      [-70, 0].forEach(v => { x.beginPath(); x.moveTo(L, py(v)); x.lineTo(W - 8, py(v)); x.stroke(); x.fillText((v < 0 ? "−" : "") + Math.abs(v), 8, py(v) + 4); });
      x.fillText("mV", 8, yT - 6);
      x.setLineDash([5, 4]); x.strokeStyle = "rgba(255,255,255,.45)"; x.beginPath(); x.moveTo(L, py(K.Vthr)); x.lineTo(W - 8, py(K.Vthr)); x.stroke(); x.setLineDash([]);
      const line = (k, col, spk) => {
        x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); let first = 1;
        REC.forEach(r => { if (r[0] < t0) return; const X = px(r[0]), Y = py(r[k]); if (first) { x.moveTo(X, Y); first = 0; } else x.lineTo(X, Y); if (r[spk]) { x.lineTo(X, py(32)); x.lineTo(X, py(r[k])); } });
        x.stroke();
      };
      line(2, "#74c0fc", 6); line(1, "#e03131", 5);
      // стимули и движение
      const yM0 = H - 10, yM1 = 152;
      x.strokeStyle = "#f76707"; x.lineWidth = 1.5;
      REC.forEach(r => { if (r[4] && r[0] >= t0) { x.beginPath(); x.moveTo(px(r[0]), yM0); x.lineTo(px(r[0]), yM0 - 9); x.stroke(); } });
      x.strokeStyle = "rgba(255,255,255,.12)"; x.lineWidth = 1; x.beginPath(); x.moveTo(L, yM0); x.lineTo(W - 8, yM0); x.stroke();
      x.strokeStyle = "#ffffff"; x.lineWidth = 2; x.beginPath(); let f = 1;
      REC.forEach(r => { if (r[0] < t0) return; const X = px(r[0]), Y = yM0 - r[3] * (yM0 - yM1); if (f) { x.moveTo(X, Y); f = 0; } else x.lineTo(X, Y); }); x.stroke();
      // легенда
      const lg = (X, col, txt) => { x.fillStyle = col; x.fillRect(X, 7, 12, 3); x.fillStyle = "rgba(255,255,255,.8)"; x.fillText(txt, X + 16, 12); return X + 24 + x.measureText(txt).width; };
      const nar = W < 460; let X = L; X = lg(X, "#e03131", nar ? TX.flexS : TX.flex); lg(X, "#74c0fc", nar ? TX.extnS : TX.extn);
      // надписът на прага е върху тъмна подложка, за да се чете и през кривата
      const tw = x.measureText(TX.thr).width; x.fillStyle = "rgba(26,28,33,.82)"; x.fillRect(L + 2, py(K.Vthr) - 17, tw + 8, 14);
      x.fillStyle = "rgba(255,255,255,.75)"; x.fillText(TX.thr, L + 6, py(K.Vthr) - 6);
      x.fillStyle = "rgba(255,255,255,.55)"; x.fillText(TX.move, L, yM1 - 3); x.fillText(fx(RECT, 0) + " s", W - 30, yM1 - 3);
    }

    /* --- интегриране --- */
    let raf = 0, nf = 0, last = performance.now(), lastEv = S.ev;
    (function loop(now) {
      raf = requestAnimationFrame(loop);
      const dtr = Math.min(0.05, (now - last) / 1000); last = now;
      if (!c.isConnected || c.offsetParent === null) return;      // скрита (изглед „Микро“)
      if (S.ev < lastEv) lastEv = S.ev;
      S = M.step(S, P, dtr);
      const d = M.derived(S, P); phF += d.rF * dtr; phE += d.rE * dtr; let sF = 0, sE = 0;
      if (phF >= 1) { phF -= Math.floor(phF); sF = 1; } if (phE >= 1) { phE -= Math.floor(phE); sE = 1; }
      REC.push([S.t, d.vF, d.vE, Math.max(S.Fi, S.E), S.ev !== lastEv, sF, sE]); lastEv = S.ev;
      while (REC.length && REC[0][0] < S.t - RECT * 1.05) REC.shift();
      trace(); if (++nf % 10 === 0) upd();
    })(performance.now());
    (window.__cleanups = window.__cleanups || []).push(() => cancelAnimationFrame(raf));

    window.__sfState = D;   // за проверка от браузърните тестове
    window.__sfSet = (o) => { Object.assign(P, o); reset(); };
    /* 3D сцената се строи чак при първото показване на изгледа „Макро“ (S1VIEW вика c.__s1show) */
    let stop3d = null, gone = false;
    const show3d = () => { if (stop3d || gone || !window.SFROG3D) return; stop3d = window.SFROG3D.mount("#" + w3.id, D); };
    (window.__cleanups = window.__cleanups || []).push(() => { gone = true; if (stop3d) { try { stop3d(); } catch (e) { } stop3d = null; } });
    if (!window.S1VIEW || window.S1VIEW.mode() === "macro") show3d(); else c.__s1show = show3d;
  }

  function wrap(id) {
    const orig = VIEWS[id]; if (typeof orig !== "function" || orig.__sfrog) return;
    const w = function (body) { const r = orig.call(this, body); try { card(body, id); } catch (e) { console.error("spinalfrog", e); } return r; };
    w.__sfrog = 1; if (orig.__frog) w.__frog = 1; VIEWS[id] = w;
  }
  ["chemsyn"].forEach(wrap);
})();
