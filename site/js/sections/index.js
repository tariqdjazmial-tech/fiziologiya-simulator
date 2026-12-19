/* ===== Нови и надградени теми: по един файл на тема в js/sections/ =====
   Зарежда се ПОСЛЕДЕН (след mod-*.js, mobile.js, glass.js). Затова файловете тук могат да заменят
   VIEWS/BOOK/TESTS/STAGES на съществуваща тема или да добавят нова. Старият код остава непокътнат.

   Добави тема: впиши имената на файловете (без .js) в PHYS_SECTIONS, в реда на зареждане:
     "<id>-3d" (3D, по избор) ПРЕДИ "<id>" (модел + zRegister), за да е готов SEC3D.<id>, когато темата се рисува.
   Договор:
     js/sections/<id>-3d.js:  SEC3D.<id> = { mount(wrapEl, getState) → stop }   — само рендерира състоянието
     js/sections/<id>.js:     zSection(id,{sec,t,after}) (само за НОВА тема) + zRegister(id,{name,view,book,tests,exp,gl,stage,en,enRe})
   За тестове: window.__SECTIONS_EXTRA=[…] зарежда допълнителни файлове; window.__sectionsReady (Promise) се изпълнява, когато всички файлове са заредени. */
window.PHYS_SECTIONS = [
  "s1-kit", // общ 3D комплект за раздел I (само window.S1K, не регистрира тема) — винаги първи
  "stg-extras", // цветове и мерни единици върху старите сцени STG_AP / STG_CH
  "neuron3d", "transport", "nka", "synapse", "chemsyn", "elecsyn", // хибрид (раздел I): transport е преди macro-pump, за да обвие той новия изглед
  "macro-pump", // макро режим „В организма“: nka → сърце (дигоксин), transport → бъбрек (диуретици)
  "ap", "channels",
  // опит „жабешки препарат“: модел → 3D → карта → отделната тема „frog“ (12.2026; преди картата обвиваше ap, channels, synapse, skeletal…)
  "frogprep", "frogprep-3d", "frogprep-ui", "frog", "spinalfrog", "spinalfrog-3d", "spinalfrog-ui",
  "cardio-3d", "cardio",
  "ecg-3d", "ecg", "ecg-read",
  "coronary-3d", "coronary",
  "shock-3d", "shock",
  "lungmech-3d", "lungmech", "surfact-3d", "surfact",
  "gasx-3d", "gasx",
  "respreg-3d", "respreg", "exercise-3d", "exercise",
  "gfr-3d", "gfr", "tubule-3d", "tubule",
  "volreg-3d", "volreg", "acidbase-3d", "acidbase", "gimot-3d", "gimot", "gisec-3d", "gisec", "absorb-3d", "absorb", "liver-3d", "liver",
  "energy-3d", "energy", "thermo-3d", "thermo", "hpaxis-3d", "hpaxis", "glucose-3d", "glucose", "calcium-3d", "calcium", "adrenal-3d", "adrenal", "menst-3d", "menst", "receptor-3d", "receptor", "reflex-3d", "reflex", "ans-3d", "ans", "eeg-3d", "eeg", "cbf-3d", "cbf", "motor-3d", "motor", "senses-3d", "senses", "baro-3d", "baro", "starling-3d", "starling", "hemo-3d", "hemo", "hbcurve-3d", "hbcurve", "hemost-3d", "hemost", "leuko-3d", "leuko", "male-3d", "male", "potassium-3d", "potassium", "bgroups-3d", "bgroups", "bp-3d", "bp",
].concat(window.__SECTIONS_EXTRA || []); // __SECTIONS_EXTRA: само за тест (addInitScript), преди темата да се включи за всички
(function () {
  "use strict";
  window.SEC3D = window.SEC3D || {};

  // нова тема в менюто: добавя я в SYLLABUS и в READY (без да пипаме index.html); за съществуваща — само ready:true и заглавие
  window.zSection = function (id, o) {
    o = o || {};
    if (typeof SYLLABUS === "undefined") return;
    let it = null, sec = null;
    SYLLABUS.forEach(s => s.items.forEach(i => { if (i.id === id) { it = i; sec = s; } }));
    if (!it) {
      sec = SYLLABUS.find(s => s.id === o.sec) || SYLLABUS[SYLLABUS.length - 1];
      it = { id, t: o.t || id, ready: true };
      const k = o.after ? sec.items.findIndex(i => i.id === o.after) : -1;
      if (k >= 0) sec.items.splice(k + 1, 0, it); else sec.items.push(it);
    } else { it.ready = true; if (o.t) it.t = o.t; }
    if (typeof READY !== "undefined") { // READY е const масив: пресъздаваме го на място, в реда на SYLLABUS
      const fresh = SYLLABUS.flatMap(s => s.items.filter(i => i.ready).map(i => Object.assign({ sec: s }, i)));
      READY.length = 0; fresh.forEach(r => READY.push(r));
    }
    try { if (typeof buildNav === "function" && typeof curView !== "undefined") buildNav(curView); } catch (e) { console.error(e); }
  };

  /* ===== 3D файловете (<id>-3d.js, общо ≈3,6 MB) не се теглят при старта =====
     За всеки се слага заместител SEC3D[id] със същия договор mount(wrap, getState) → stop.
     Файлът се тегли при влизане в темата (hashchange) или при първото mount; тогава сам заменя заместителя с истинския обект.
     Изключения: frogprep-3d и spinalfrog-3d (малки, ползват FROG3D/SFROG3D). window.__SECTIONS_EAGER=1 връща стария режим. */
  const all = (window.PHYS_SECTIONS || []).filter(Boolean);
  const isLazy = n => !window.__SECTIONS_EAGER && /-3d$/.test(n) && !/^(frogprep|spinalfrog)-3d$/.test(n);
  const pend = {};
  const need = id => pend[id] || (pend[id] = new Promise((ok, bad) => {
    const s = document.createElement("script"); s.src = "js/sections/" + id + "-3d.js";
    s.onload = () => ok(); s.onerror = () => { delete pend[id]; bad(new Error("Липсва js/sections/" + id + "-3d.js")); };
    document.body.appendChild(s);
  }));
  all.filter(isLazy).forEach(n => {
    const id = n.slice(0, -3);
    window.SEC3D[id] = { __lazy: true, mount(wrap, getState) {
      let stop = null, dead = false; const pre = window.__pre3d;      // предварителното (скрито) построяване важи и за забавеното mount
      // докато <id>-3d.js се тегли: празен 3D прозорец с ЕКГ капака (L3), за да не стои празно място и страницата да не подскача
      let ph = null; try { const el = typeof wrap === "string" ? document.querySelector(wrap) : wrap; if (el && el.appendChild && window.L3 && !el.matches(".v3d") && !el.querySelector(".v3d,.load3")) {   /* wrap3D вече носи капака */ ph = document.createElement("div"); ph.className = "v3d l3-ph"; ph.style.cssText = "position:relative;width:100%;height:min(460px,60vh);border-radius:6px;overflow:hidden"; el.appendChild(ph); L3.show(ph); } } catch (e) { ph = null; }
      const unph = () => { if (ph) { ph.remove(); ph = null; } };
      need(id).then(() => {
        unph(); const real = window.SEC3D[id]; if (dead || !real || real.__lazy) return;
        const keep = window.__pre3d; window.__pre3d = pre;
        try { const r = real.mount(wrap, getState); if (typeof r === "function") stop = r; } catch (e) { console.error(e); if (typeof show3DError === "function") try { show3DError(typeof wrap === "string" ? document.querySelector(wrap) : wrap, e); } catch (e2) { } }
        finally { window.__pre3d = keep; }
      }).catch(e => { unph(); console.error(e); if (typeof show3DError === "function") try { show3DError(typeof wrap === "string" ? document.querySelector(wrap) : wrap, e); } catch (e2) { } });
      return () => { dead = true; unph(); if (stop) { const f = stop; stop = null; try { f(); } catch (e) { console.error(e); } } };
    } };
  });
  window.__sec3dNeed = id => (window.SEC3D[id] && window.SEC3D[id].__lazy ? need(id) : Promise.resolve());
  const warm3d = () => { const id = (location.hash || "").replace(/^#/, "").split(/[?&/]/)[0]; if (id && window.SEC3D[id] && window.SEC3D[id].__lazy) need(id).catch(() => { }); };
  addEventListener("hashchange", warm3d); warm3d();

  const list = all.filter(n => !isLazy(n));
  window.__sectionsReady = new Promise(done => {
    if (!list.length) return done([]);
    const res = []; let left = list.length;
    list.forEach(name => {
      const s = document.createElement("script");
      s.src = "js/sections/" + name + ".js";
      s.async = false; // запазва реда на изпълнение
      s.onload = () => { res.push([name, true]); if (!--left) done(res); };
      s.onerror = () => { console.error("Липсва js/sections/" + name + ".js"); res.push([name, false]); if (!--left) done(res); };
      document.body.appendChild(s);
    });
  });
})();
