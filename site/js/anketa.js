/* ===== Анкета за симулациите (временен инструмент за автора) =====
   Под всяка жива симулация стои лента с три избора — „Остави“, „Вземи за пример“, „Подай на Astra“ — и поле за бележка.
   „Обобщение“ показва всички теми, общо поле за указания и бутон, който копира отговорите като текст за чата.
   Нищо не се праща никъде: отговорите се пазят в localStorage (pn_anketa_v1) на устройството.
   Файлът не пипа темите: чете READY/curView/store от ядрото и добавя свои елементи в <body> и най-горе в #main на началната страница. */
(function () {
  "use strict";
  const KEY = "pn_anketa_v1";
  const ASTRA = ["thermo", "hpaxis", "glucose", "calcium", "adrenal"];      // вече преработени от Astra 6.3
  const P = {
    "Анкета за симулациите": "Simulation survey",
    "Отвори всяка симулация, пробвай я и избери какво да стане с нея. Отговорите се пазят на това устройство.": "Open each simulation, try it and choose what should happen to it. Your answers stay on this device.",
    "Започни анкетата": "Start the survey", "Продължи": "Continue", "Обобщение": "Summary",
    "Остави": "Keep", "Вземи за пример": "Use as example", "Подай на Astra": "Send to Astra",
    "Бележка за тази симулация (по избор)": "Note on this simulation (optional)",
    "Предишна симулация": "Previous simulation", "Следваща симулация": "Next simulation",
    "Свий лентата": "Collapse the bar", "Разгъни лентата": "Expand the bar", "Затвори": "Close",
    "нова от Astra": "new from Astra", "Оценени": "Rated", "от": "of",
    "Общи указания": "General instructions",
    "Какво да направя след анкетата? Например кое е най-важно, какво да не се пипа, какво ти харесва в примерите.": "What should I do after the survey? For example what matters most, what must not be touched, what you like about the examples.",
    "Копирай отговорите": "Copy the answers",
    "Копирано. Постави текста в чата с Claude.": "Copied. Paste the text into the chat with Claude.",
    "Копирането не е разрешено тук. Маркирай текста отдолу и го копирай ръчно.": "Copying is not allowed here. Select the text below and copy it manually.",
    "Текст за чата": "Text for the chat",
    "Изчисти отговорите": "Clear the answers", "Натисни пак, за да изтриеш всичко": "Press again to delete everything",
    "Изключи анкетата": "Turn the survey off", "Отвори": "Open", "има бележка": "has a note",
    "без отговор": "no answer", "остави": "keep", "пример": "example", "астра": "astra",
    "АНКЕТА PhysioNova": "PhysioNova SURVEY", "ОБЩИ УКАЗАНИЯ": "GENERAL INSTRUCTIONS", "бележка": "note", "няма": "none",
    "БЕЗ ОТГОВОР": "NO ANSWER"
  };
  const EN = (window.__EN = window.__EN || {}); Object.keys(P).forEach(k => { if (!EN[k]) EN[k] = P[k]; });
  const isEN = () => window.PHYS_LANG === "en";
  const L = s => (isEN() && P[s]) ? P[s] : s;
  const TT = s => { try { return typeof window.T === "function" ? window.T(s) : s; } catch (e) { return s; } };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let S = { on: false, min: false, gen: "", a: {} };
  try { const r = JSON.parse(localStorage.getItem(KEY) || "null"); if (r && typeof r === "object") S = Object.assign(S, r, { a: Object.assign({}, r.a) }); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const topics = () => { try { return READY; } catch (e) { return []; } };
  const view = () => { try { return curView; } catch (e) { return (location.hash || "").slice(1); } };
  const ans = id => S.a[id] || (S.a[id] = { c: "", n: "" });
  const done = () => topics().filter(t => S.a[t.id] && S.a[t.id].c).length;

  const css = `
#ankBar{position:fixed;left:0;right:0;bottom:0;z-index:60;display:none;padding:8px 12px calc(8px + env(safe-area-inset-bottom,0px));background:color-mix(in srgb,var(--panel,#fff) 94%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-top:1px solid var(--line,rgba(29,29,31,.12));box-shadow:0 -10px 28px rgba(10,12,16,.14);color:var(--ink,#1D1D1F)}
html.ank-on #ankBar{display:block}
html.fs-lock #ankBar,html.ank-ov #ankBar{display:none}
#ankBar .ank-in{max-width:980px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
#ankBar .ank-top{display:flex;align-items:center;gap:8px}
#ankBar .ank-ttl{flex:1;min-width:0;display:flex;align-items:baseline;gap:8px;font-size:15px;line-height:1.25}
#ankBar .ank-ttl b{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
#ankBar .ank-n{color:var(--muted,#5E5E63);font-variant-numeric:tabular-nums;white-space:nowrap;font-size:14px}
.ank-badge{flex:none;font-size:12px;line-height:1;padding:4px 8px;border-radius:999px;border:1px solid var(--line,rgba(29,29,31,.12));color:var(--pri,#C8102E);white-space:nowrap}
#ankBar .b,#ankOv .b{min-height:44px;min-width:44px}
#ankBar .ank-ic{flex:none;padding:0;width:44px;display:inline-flex;align-items:center;justify-content:center}
#ankBar .ank-list{flex:none;display:inline-flex;align-items:center;gap:6px}
#ankBar .ank-ch{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#ankBar .ank-ch .b{width:100%;padding-left:6px;padding-right:6px;justify-content:center;text-align:center;white-space:normal;line-height:1.15}
.ank-note,.ank-gen,.ank-out{width:100%;box-sizing:border-box;font:inherit;font-size:16px;line-height:1.35;color:var(--ink,#1D1D1F);background:var(--chip,#F1F2F4);border:1px solid var(--line,rgba(29,29,31,.12));border-radius:12px;padding:10px 12px;resize:vertical}
.ank-note{min-height:44px;height:44px;max-height:30vh}
.ank-note:focus,.ank-gen:focus,.ank-out:focus{outline:2px solid var(--pri,#C8102E);outline-offset:1px}
html.ank-min #ankBar .ank-ch,html.ank-min #ankBar .ank-note{display:none}
html.ank-min #ankBar .ank-min-b svg{transform:rotate(180deg)}
html.ank-on #main{padding-bottom:calc(var(--ankH,170px) + 28px)!important}
html.ank-on .ft-fab{bottom:calc(var(--ankB,0px) + var(--ankH,170px) + 10px)!important}
html.ank-on #testbadge{bottom:calc(var(--ankB,0px) + var(--ankH,170px) + 14px)!important}
html.ank-ov .ft-fab,html.ank-ov #testbadge{display:none!important}
#ankHome{margin-bottom:16px}
#ankHome h3{margin:0 0 6px;font-size:19px}
#ankHome p{margin:0 0 12px;color:var(--muted,#5E5E63)}
#ankHome .ank-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
#ankOv{position:fixed;inset:0;z-index:2147481000;display:none;background:var(--ankBg,#F5F5F7);color:var(--ink,#1D1D1F);overflow:auto;-webkit-overflow-scrolling:touch}
html.ank-ov #ankOv{display:block}
html.ank-ov body{overflow:hidden}
#ankOv .ank-w{max-width:900px;margin:0 auto;padding:16px 16px calc(40px + env(safe-area-inset-bottom,0px))}
#ankOv .ank-h{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:12px;padding:10px 0;background:var(--ankBg,#F5F5F7)}
#ankOv .ank-h h2{flex:1;margin:0;font-size:22px;line-height:1.2}
#ankOv .ank-p{color:var(--muted,#5E5E63);margin:0 0 14px}
#ankOv label.ank-l{display:block;font-weight:600;margin:14px 0 6px}
#ankOv .ank-sec{margin:22px 0 8px;font-size:14px;letter-spacing:.02em;color:var(--muted,#5E5E63);font-weight:600}
#ankOv .ank-it{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 12px;align-items:center;padding:10px 12px;margin-bottom:8px;border:1px solid var(--line,rgba(29,29,31,.12));border-radius:14px;background:var(--panel,#fff)}
#ankOv .ank-it .ank-name{min-width:0;display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center}
#ankOv .ank-it .ank-open{text-align:left;font:inherit;font-weight:600;color:inherit;background:none;border:0;padding:6px 0;min-height:44px;cursor:pointer;text-decoration:underline;text-decoration-color:var(--line,rgba(29,29,31,.2));text-underline-offset:3px}
#ankOv .ank-it .ank-open:focus-visible{outline:2px solid var(--pri,#C8102E);outline-offset:2px;border-radius:6px}
#ankOv .ank-it .ank-nt{font-size:13px;color:var(--muted,#5E5E63)}
#ankOv .ank-it .ank-c{display:flex;gap:8px}
#ankOv .ank-it .ank-c .b{padding-left:10px;padding-right:10px;font-size:14px;justify-content:center;text-align:center;white-space:normal;line-height:1.15}
#ankOv .ank-f{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:18px}
#ankOv .ank-msg{min-height:22px;margin:10px 0 6px;color:var(--muted,#5E5E63)}
.ank-out{font-size:14px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
@media (max-width:700px){
  #ankBar{padding-left:8px;padding-right:8px}
  #ankBar .ank-list span{display:none}
  #ankBar .ank-list{width:44px;padding:0;justify-content:center}
  #ankBar .ank-ch .b{font-size:14px}
  #ankBar .ank-ttl .ank-badge{display:none}
  #ankOv .ank-it{grid-template-columns:minmax(0,1fr)}
  #ankOv .ank-it .ank-c{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
  #ankOv .ank-it .ank-c .b{padding-left:4px;padding-right:4px;font-size:13px}
}
`;
  const svg = d => '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
  const I = { prev: svg('<path d="M15 5l-7 7 7 7"/>'), next: svg('<path d="M9 5l7 7-7 7"/>'), min: svg('<path d="M6 9l6 6 6-6"/>'), list: svg('<path d="M5 7h14M5 12h14M5 17h14"/>'), x: svg('<path d="M6 6l12 12M18 6L6 18"/>') };
  const CH = [["keep", "Остави"], ["ex", "Вземи за пример"], ["astra", "Подай на Astra"]];
  const root = document.documentElement;
  let bar = null, ov = null, cur = null, lastLang = null, clearArm = 0;

  function ensure() {
    if (!document.getElementById("ank-css")) { const s = document.createElement("style"); s.id = "ank-css"; s.textContent = css; document.head.appendChild(s); }
    if (bar && bar.isConnected && lastLang === isEN()) return;
    if (bar) bar.remove(); if (ov) { ov.remove(); ov = null; root.classList.remove("ank-ov"); }
    lastLang = isEN(); cur = null;
    bar = document.createElement("div"); bar.id = "ankBar"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", L("Анкета за симулациите"));
    bar.innerHTML = '<div class="ank-in"><div class="ank-top">' +
      '<button type="button" class="b ank-ic" data-a="prev" aria-label="' + esc(L("Предишна симулация")) + '">' + I.prev + "</button>" +
      '<div class="ank-ttl"><span class="ank-n"></span><b></b><span class="ank-badge" hidden>' + esc(L("нова от Astra")) + "</span></div>" +
      '<button type="button" class="b ank-list" data-a="list" aria-label="' + esc(L("Обобщение")) + '">' + I.list + "<span>" + esc(L("Обобщение")) + "</span></button>" +
      '<button type="button" class="b ank-ic" data-a="next" aria-label="' + esc(L("Следваща симулация")) + '">' + I.next + "</button>" +
      '<button type="button" class="b ank-ic ank-min-b" data-a="min" aria-label="' + esc(L("Свий лентата")) + '">' + I.min + "</button></div>" +
      '<div class="ank-ch" role="group">' + CH.map(c => '<button type="button" class="b" data-c="' + c[0] + '" aria-pressed="false">' + esc(L(c[1])) + "</button>").join("") + "</div>" +
      '<textarea class="ank-note" rows="1" aria-label="' + esc(L("Бележка за тази симулация (по избор)")) + '" placeholder="' + esc(L("Бележка за тази симулация (по избор)")) + '"></textarea></div>';
    document.body.appendChild(bar);
    bar.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.c && cur) { const a = ans(cur); a.c = a.c === b.dataset.c ? "" : b.dataset.c; save(); paint(); return; }
      const act = b.dataset.a;
      if (act === "prev" || act === "next") step(act === "next" ? 1 : -1);
      else if (act === "list") openOv();
      else if (act === "min") { S.min = !S.min; save(); paint(); measure(); }
    });
    const note = bar.querySelector(".ank-note");
    note.addEventListener("input", () => { if (cur) { ans(cur).n = note.value; save(); } });
    if (window.visualViewport) { visualViewport.addEventListener("resize", place); visualViewport.addEventListener("scroll", place); }
    addEventListener("resize", () => { place(); measure(); });
  }

  function go(id) { try { store.set("tab_" + id, "sim"); } catch (e) { } closeOv(); if ((location.hash || "").slice(1) === id) { const t = document.querySelector('#main [role=tab][data-tab=sim]'); if (t) t.click(); } else location.hash = "#" + id; }
  function simTab() { const t = document.querySelector('#main [role=tab][data-tab=sim]'); if (t && t.getAttribute("aria-selected") !== "true") t.click(); }   // в анкетата темата се отваря направо на симулацията
  function step(d) { const T = topics(); if (!T.length) return; let i = T.findIndex(t => t.id === cur); i = i < 0 ? 0 : (i + d + T.length) % T.length; go(T[i].id); }
  function firstOpen() { const T = topics(); const t = T.find(t => !(S.a[t.id] && S.a[t.id].c)) || T[0]; return t && t.id; }

  function place() {            // лентата стои над долното меню на телефона и над екранната клавиатура
    if (!bar) return; let b = 0; const tb = document.getElementById("tabbar");
    if (tb && getComputedStyle(tb).display !== "none") b = Math.round(tb.getBoundingClientRect().height);
    const vv = window.visualViewport; if (vv) { const kb = Math.round(innerHeight - vv.height - vv.offsetTop); if (kb > 80) b = kb; }
    bar.style.bottom = b + "px"; root.style.setProperty("--ankB", b + "px");
  }
  function measure() { if (bar && root.classList.contains("ank-on")) root.style.setProperty("--ankH", Math.round(bar.getBoundingClientRect().height) + "px"); }

  function paint() {
    if (!bar) return; const T = topics(), i = T.findIndex(t => t.id === cur), it = T[i]; if (!it) return;
    const a = ans(cur);
    bar.querySelector(".ank-n").textContent = (i + 1) + "/" + T.length;
    bar.querySelector(".ank-ttl b").textContent = TT(it.t);
    bar.querySelector(".ank-badge").hidden = !ASTRA.includes(cur);
    bar.querySelectorAll("[data-c]").forEach(b => { const on = a.c === b.dataset.c; b.classList.toggle("primary", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    const note = bar.querySelector(".ank-note"); if (document.activeElement !== note && note.value !== (a.n || "")) note.value = a.n || "";
    root.classList.toggle("ank-min", !!S.min);
    bar.querySelector(".ank-min-b").setAttribute("aria-label", L(S.min ? "Разгъни лентата" : "Свий лентата"));
  }

  function homeCard() {
    const mn = document.getElementById("main"); if (!mn) return; let c = document.getElementById("ankHome");
    if (view() !== "home") { if (c) c.remove(); return; }
    const T = topics(), sig = (S.on ? 1 : 0) + ":" + done() + ":" + T.length + ":" + isEN();
    if (c && c.isConnected && c.dataset.sig === sig && mn.firstElementChild === c) return;
    if (c) c.remove();
    c = document.createElement("div"); c.id = "ankHome"; c.className = "card"; c.dataset.sig = sig;
    c.innerHTML = "<h3>" + esc(L("Анкета за симулациите")) + "</h3><p>" + esc(L("Отвори всяка симулация, пробвай я и избери какво да стане с нея. Отговорите се пазят на това устройство.")) +
      (S.on ? " <b>" + esc(L("Оценени") + " " + done() + " " + L("от") + " " + T.length) + "</b>" : "") + '</p><div class="ank-row">' +
      '<button type="button" class="b primary" data-a="start">' + esc(L(S.on ? "Продължи" : "Започни анкетата")) + "</button>" +
      (S.on ? '<button type="button" class="b" data-a="list">' + esc(L("Обобщение")) + "</button>" : "") + "</div>";
    c.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.a === "start") { S.on = true; save(); const id = firstOpen(); if (id) go(id); } else openOv(); });
    mn.insertBefore(c, mn.firstChild);
  }

  function resultText() {
    const T = topics(), d = new Date(), lab = { keep: L("остави"), ex: L("пример"), astra: L("астра") };
    const out = [L("АНКЕТА PhysioNova") + " · " + d.toISOString().slice(0, 10) + " · " + L("Оценени") + " " + done() + " " + L("от") + " " + T.length,
      L("ОБЩИ УКАЗАНИЯ") + ": " + ((S.gen || "").trim() || L("няма")), ""];
    ["ex", "astra", "keep"].forEach(k => T.forEach(t => { const a = S.a[t.id]; if (a && a.c === k) out.push("[" + lab[k] + "] " + t.id + " — " + t.t + ((a.n || "").trim() ? " | " + L("бележка") + ": " + a.n.trim().replace(/\s*\n\s*/g, " / ") : "")); }));
    const rest = T.filter(t => !(S.a[t.id] && S.a[t.id].c));
    rest.forEach(t => { const a = S.a[t.id]; if (a && (a.n || "").trim()) out.push("[" + L("без отговор") + "] " + t.id + " — " + t.t + " | " + L("бележка") + ": " + a.n.trim().replace(/\s*\n\s*/g, " / ")); });
    const quiet = rest.filter(t => !(S.a[t.id] && (S.a[t.id].n || "").trim())); if (quiet.length) out.push("", L("БЕЗ ОТГОВОР") + ": " + quiet.map(t => t.id).join(", "));
    return out.join("\n");
  }

  function openOv() {
    ensure(); if (ov) ov.remove(); clearArm = 0;
    const T = topics(); ov = document.createElement("div"); ov.id = "ankOv"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", L("Анкета за симулациите"));
    let h = '<div class="ank-w"><div class="ank-h"><h2>' + esc(L("Анкета за симулациите")) + '</h2><button type="button" class="b ank-ic" data-a="close" aria-label="' + esc(L("Затвори")) + '">' + I.x + "</button></div>" +
      '<p class="ank-p" id="ankProg"></p>' +
      '<label class="ank-l" for="ankGen">' + esc(L("Общи указания")) + '</label><textarea id="ankGen" class="ank-gen" rows="5" placeholder="' + esc(L("Какво да направя след анкетата? Например кое е най-важно, какво да не се пипа, какво ти харесва в примерите.")) + '"></textarea>';
    let sec = null;
    T.forEach(t => {
      if (t.sec !== sec) { sec = t.sec; h += '<div class="ank-sec">' + esc(sec.id + ". " + TT(sec.name)) + "</div>"; }
      h += '<div class="ank-it" data-id="' + esc(t.id) + '"><div class="ank-name"><button type="button" class="ank-open" data-a="open">' + esc(TT(t.t)) + "</button>" +
        (ASTRA.includes(t.id) ? '<span class="ank-badge">' + esc(L("нова от Astra")) + "</span>" : "") + '<span class="ank-nt"></span></div><div class="ank-c" role="group">' +
        CH.map(c => '<button type="button" class="b" data-c="' + c[0] + '" aria-pressed="false">' + esc(L(c[1])) + "</button>").join("") + "</div></div>";
    });
    h += '<div class="ank-f"><button type="button" class="b primary" data-a="copy">' + esc(L("Копирай отговорите")) + '</button><button type="button" class="b" data-a="clear">' + esc(L("Изчисти отговорите")) + '</button><button type="button" class="b" data-a="off">' + esc(L("Изключи анкетата")) + "</button></div>" +
      '<p class="ank-msg" id="ankMsg" role="status"></p><label class="ank-l" for="ankOut">' + esc(L("Текст за чата")) + '</label><textarea id="ankOut" class="ank-out" rows="10" readonly></textarea></div>';
    ov.innerHTML = h; document.body.appendChild(ov); root.classList.add("ank-ov");
    ov.style.setProperty("--ankBg", solidBg());
    const gen = ov.querySelector("#ankGen"), outEl = ov.querySelector("#ankOut"), msg = ov.querySelector("#ankMsg");
    gen.value = S.gen || "";
    const refresh = () => {
      ov.querySelector("#ankProg").textContent = L("Оценени") + " " + done() + " " + L("от") + " " + T.length;
      ov.querySelectorAll(".ank-it").forEach(r => { const a = S.a[r.dataset.id] || {}; r.querySelectorAll("[data-c]").forEach(b => { const on = a.c === b.dataset.c; b.classList.toggle("primary", on); b.setAttribute("aria-pressed", on ? "true" : "false"); }); r.querySelector(".ank-nt").textContent = (a.n || "").trim() ? L("има бележка") : ""; });
      outEl.value = resultText();
    };
    gen.addEventListener("input", () => { S.gen = gen.value; save(); outEl.value = resultText(); });
    ov.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return; const row = b.closest(".ank-it"), act = b.dataset.a;
      if (act !== "clear" && clearArm) { clearArm = 0; const cb = ov.querySelector('[data-a="clear"]'); if (cb) cb.textContent = L("Изчисти отговорите"); }
      if (b.dataset.c && row) { const a = ans(row.dataset.id); a.c = a.c === b.dataset.c ? "" : b.dataset.c; if (!S.on) S.on = true; save(); refresh(); return; }
      if (act === "open" && row) { S.on = true; save(); go(row.dataset.id); }
      else if (act === "close") closeOv();
      else if (act === "off") { S.on = false; save(); closeOv(); sync(); }
      else if (act === "clear") { if (!clearArm) { clearArm = 1; b.textContent = L("Натисни пак, за да изтриеш всичко"); } else { clearArm = 0; S.a = {}; S.gen = ""; gen.value = ""; save(); b.textContent = L("Изчисти отговорите"); refresh(); } }
      else if (act === "copy") {
        const txt = resultText(); outEl.value = txt;
        const ok = () => { msg.textContent = L("Копирано. Постави текста в чата с Claude."); }, bad = () => { msg.textContent = L("Копирането не е разрешено тук. Маркирай текста отдолу и го копирай ръчно."); try { outEl.focus(); outEl.select(); } catch (e) { } };
        const legacy = () => { try { outEl.focus(); outEl.select(); outEl.setSelectionRange(0, txt.length); (document.execCommand("copy") ? ok : bad)(); } catch (e) { bad(); } };
        try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, legacy); else legacy(); } catch (e) { legacy(); }
      }
    });
    ov.addEventListener("keydown", e => { if (e.key === "Escape") closeOv(); });
    refresh(); ov.scrollTop = 0; const cl = ov.querySelector('[data-a="close"]'); if (cl) try { cl.focus({ preventScroll: true }); } catch (e) { }
  }
  function solidBg() {          // темата „стъкло“ прави --bg/--panel полупрозрачни; обобщението иска плътен фон
    const pr = document.createElement("i"); pr.style.cssText = "position:absolute;visibility:hidden;color:var(--ink,#1D1D1F)"; document.body.appendChild(pr);
    const m = (getComputedStyle(pr).color.match(/[\d.]+/g) || [29, 29, 31]).map(Number); pr.remove();
    return (m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11) > 140 ? "#14171C" : "#F5F5F7";     // светъл текст → тъмна тема
  }
  function closeOv() { if (ov) { ov.remove(); ov = null; } root.classList.remove("ank-ov"); sync(); }

  function sync() {
    if (!document.body) return; const v = view(), T = topics(), isTopic = T.some(t => t.id === v);
    if (lastLang !== null && lastLang !== isEN() && bar) { ensure(); }
    homeCard();
    const show = S.on && isTopic;
    if (show) {
      ensure(); const was = root.classList.contains("ank-on"); root.classList.add("ank-on");
      if (cur !== v) { cur = v; const note = bar.querySelector(".ank-note"); note.value = ans(v).n || ""; paint(); place(); measure(); simTab(); }
      else if (!was) { paint(); place(); measure(); }
    } else { root.classList.remove("ank-on"); cur = null; }
  }
  window.__anketa = { open: openOv, text: resultText, state: () => S, sync };
  addEventListener("hashchange", () => setTimeout(sync, 60));
  setInterval(sync, 700);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sync); else sync();
})();
