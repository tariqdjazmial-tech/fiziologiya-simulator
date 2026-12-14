/* ===== Предварително зареждане на 3D: потребителят не чака моделите, когато отвори „Симулация“. =====
   1) Веднага след зареждането на страницата (в празно време): three.js + GLTFLoader (CDN), RoomEnvironment — в HTTP кеша.
   2) При отваряне на тема (hash): моделите ѝ се изтеглят и разчитат, докато потребителят чете теорията
      (ORG.warm(id) кешира разчетения GLB; сърцето от ЕКГ → window.__HB, откъдето го чете loadHeartGLB()).
   3) Моделите, които една тема реално е ползвала, се запомнят (localStorage) → следващия път се зареждат още при влизане.
   Не пипа сцените: само пълни кешовете, които те вече ползват. */
(function () {
  "use strict";
  const KEY = "pz_models", SEED = { cardio: ["org:heart_a4c"], coronary: ["hb:hglb3"], ecg: ["hb:hglb3", "url:m/patient.txt", "url:m/bp_bone.txt", "url:m/bp_cart.txt"] };
  let learned = {}; try { learned = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { learned = {}; }
  const viewId = () => (location.hash || "").replace(/^#/, "").split(/[?&/]/)[0];
  const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 300));
  const done = new Set();
  let libs = null;
  const loadLibs = () => libs || (libs = (typeof loadThree === "function" ? loadThree() : Promise.resolve()).then(() => {
    if (typeof ROOMENV_URL === "string") { const l = document.createElement("link"); l.rel = "prefetch"; l.as = "script"; l.href = ROOMENV_URL; document.head.appendChild(l); }
    if (typeof loadScript === "function" && typeof GLTF_URL === "string" && !(window.THREE && THREE.GLTFLoader)) return loadScript(GLTF_URL);
  }).catch(() => { libs = null; }));
  function warm(k) {
    if (done.has(k)) return; done.add(k);
    const [t, v] = [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)];
    if (t === "org") loadLibs().then(() => window.ORG && ORG.warm && ORG.warm(v)).catch(() => done.delete(k));
    else if (t === "hb") { window.__HB = window.__HB || {};
      if (!window.__HB[v]) fetch("m/" + v + ".txt").then(r => (r.ok ? r.text() : null)).then(s => { if (s && !window.__HB[v]) window.__HB[v] = s.trim(); }).catch(() => done.delete(k));
      loadLibs(); }
    else if (t === "url") fetch(v).catch(() => done.delete(k));
  }
  function forView() {
    const v = viewId(); if (!v) return;
    (SEED[v] || []).concat(learned[v] || []).forEach(k => idle(() => warm(k)));
  }
  // запомняне: какво зарежда темата (ORG.load, сърцето от ЕКГ, файлове от m/)
  function note(k) {
    const v = viewId(); if (!v || /^hb:hglb[12]$/.test(k)) return; const a = learned[v] || (learned[v] = []);
    if (a.indexOf(k) < 0 && a.length < 12) { a.push(k); try { localStorage.setItem(KEY, JSON.stringify(learned)); } catch (e) { /* пълно хранилище */ } }
  }
  if (window.ORG && ORG.load) { const l0 = ORG.load; ORG.load = function (id) { note("org:" + id); return l0.apply(this, arguments); }; }
  if (typeof window.loadHeartGLB === "function") { const h0 = window.loadHeartGLB; window.loadHeartGLB = function () { note("hb:hglb3"); return h0.apply(this, arguments); }; }
  if (window.fetch) { const f0 = window.fetch; window.fetch = function (u) { try { const s = typeof u === "string" ? u : u && u.url; if (s && /^m\/[\w-]+\.txt$/.test(s) && !/^m\/(hglb\d|lglb1|lvglb|arcbin|org_)/.test(s)) note("url:" + s); } catch (e) { /* без запомняне */ } return f0.apply(this, arguments); }; }
  // панелът „Симулация“, построен предварително: извън екрана, невидим, без влияние върху страницата (index.html → renderBook)
  { const st = document.createElement("style"); st.id = "pz-pre"; st.textContent = "#tab_sim.pz-pre{position:fixed!important;left:-400vw!important;top:0!important;visibility:hidden!important;pointer-events:none!important;animation:none!important}"; document.head.appendChild(st); }
  addEventListener("hashchange", forView);
  // 4) Сърцето за „Сърдечен цикъл“ (≈ 2,9 MB) — най-тежкият модел: изтегля се и се разчита
  //    във фонов режим скоро след отварянето на сайта, каквато и да е темата (без при „пести данни“ и бавна мрежа).
  const slow = () => { const c = navigator.connection; return !!(c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ""))); };
  const bg = () => { if (window.__noPre3d || slow()) return; idle(() => warm("org:heart_a4c")); };   // сърцето от ЕКГ (hglb3) вече се изтегля от зареждащия код в index.html
  const start = () => { idle(loadLibs); forView(); setTimeout(bg, 3000); };
  if (document.readyState === "complete") start(); else addEventListener("load", start);
})();
