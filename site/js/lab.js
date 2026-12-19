/* ===== „Лаборатория“: причина и следствие в един екран =====
   В темите с поетапна 3D сцена + модел (mkSim) плъзгачите стояха ≈1900 px под сцената: студентът местеше плъзгач и не
   виждаше как 3D-то реагира (ревю design/review/SIM_REDESIGN_PLAN.md, т. 1.2). Този файл, без да пипа темите:
     1) качва плъзгачите веднага под пресетите (контроли → схема → числа → графики);
     2) докато картата на модела е на екрана, закача 3D прозореца горе (фиксирана лента), за да се вижда отговорът.
   3D кутията се мести в <body> само докато е закачена (картите са с backdrop-filter и „fixed“ вътре в тях не работи);
   на мястото ѝ стои празен блок със същата височина, така че страницата не подскача. */
(function () {
  "use strict";
  const EN = (window.__EN = window.__EN || {});
  EN["Скрий 3D изгледа"] = "Hide the 3D view"; EN["Закачи 3D изгледа"] = "Pin the 3D view";
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const css = `
#zlabHost{position:fixed;z-index:30;pointer-events:none}
#zlabHost:not(:empty)::before{content:"";position:absolute;left:0;right:0;top:-10px;height:24px;background:var(--bg,#F5F5F7);z-index:-1}
#zlabHost>.v3d{pointer-events:auto;width:100%!important;margin:0!important;border-radius:14px;box-shadow:0 14px 34px rgba(10,12,16,.34),0 0 0 1px rgba(255,255,255,.08)}
#zlabHost>.v3d .fs-btn{display:none!important}
.zlab-x{position:absolute;top:10px;right:10px;z-index:5;width:40px;height:40px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(28,30,36,.72);color:#fff;display:none;align-items:center;justify-content:center;cursor:pointer;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);-webkit-tap-highlight-color:transparent}
#zlabHost>.v3d .zlab-x{display:flex}
.zlab-x:focus-visible{outline:2px solid var(--pri,#C8102E);outline-offset:2px}
.zlab-ph{border-radius:14px;background:color-mix(in srgb,var(--ink,#1D1D1F) 6%,transparent)}
#main .card>.zsl.zlab-sl{margin:10px 0 4px}
html.fs-lock #zlabHost{display:none}
`;
  const ICO = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const PIN = false;   // 16.12.2026, анкета: „Не искам симулацията да слиза надолу, когато скролвам надолу“ → закачането е изключено, остава само подредбата на плъзгачите
  let st = null, raf = 0, host = null;

  function ensure() {
    if (!document.getElementById("zlab-css")) { const s = document.createElement("style"); s.id = "zlab-css"; s.textContent = css; document.head.appendChild(s); }
    if (!host || !host.isConnected) { host = document.createElement("div"); host.id = "zlabHost"; document.body.appendChild(host); }
  }
  // долният ръб на горната лента (и на лепкавите раздели „Теория · Симулация…“, ако са залепнали под нея)
  function topEdge() {
    const hb = document.querySelector("header.bar"); let y = hb ? hb.getBoundingClientRect().bottom : 56;
    const tabs = document.querySelector("#main .booktabs");
    if (tabs) { const r = tabs.getBoundingClientRect(); if (r.height && r.top < y + 14 && r.bottom > y) y = r.bottom; }
    return Math.round(y) + 2;
  }
  const pinH = () => (innerWidth <= 700 ? Math.round(Math.min(290, innerHeight * 0.34)) : Math.round(Math.min(360, innerHeight * 0.31)));

  function drop() {                                   // темата е сменена: махни всичко наше
    if (st) { if (st.pinned) { try { st.box.remove(); } catch (e) { } } st = null; }
    if (host) host.textContent = "";
  }
  function setup() {
    if (st && (st.pinned ? !st.ph.isConnected : !st.box.isConnected)) drop();
    if (st) return;
    const sim = document.getElementById("simBody"); if (!sim) return;
    const box = sim.querySelector(".stage-card .v3d"), pre = sim.querySelector("#zPre"), mk = pre && pre.closest(".card");
    if (!mk) return;
    // 1) контролите първи
    const zsl = mk.querySelector(":scope > .zsl"), btns = mk.querySelector(":scope > .btns");
    if (zsl && btns && btns.nextElementSibling !== zsl) { btns.after(zsl); zsl.classList.add("zlab-sl"); }
    if (!box) return;
    ensure();
    const x = document.createElement("button"); x.type = "button"; x.className = "zlab-x"; x.innerHTML = ICO;
    x.setAttribute("aria-label", TT("Скрий 3D изгледа")); x.title = x.getAttribute("aria-label");
    x.addEventListener("pointerdown", e => e.stopPropagation());
    x.addEventListener("click", e => { e.stopPropagation(); if (st) { st.off = true; unpin(); } });
    box.appendChild(x);
    st = { sim, box, mk, x, ph: null, pinned: false, off: false, h0: "" };
    sched();
  }
  function place(top, h) {
    const r = st.sim.getBoundingClientRect();
    host.style.left = Math.round(r.left) + "px"; host.style.width = Math.round(r.width) + "px"; host.style.top = top + "px";
    st.box.style.setProperty("height", h + "px", "important");
  }
  function pin(top, h) {
    const b = st.box, ph = document.createElement("div"); ph.className = "zlab-ph"; ph.style.height = b.offsetHeight + "px";
    st.h0 = b.style.getPropertyValue("height"); st.hp = b.style.getPropertyPriority("height");
    b.before(ph); st.ph = ph; host.appendChild(b); st.pinned = true; place(top, h);
  }
  function unpin() {
    if (!st || !st.pinned) return; const b = st.box;
    if (st.h0) b.style.setProperty("height", st.h0, st.hp || ""); else b.style.removeProperty("height");
    if (st.ph.isConnected) st.ph.replaceWith(b); else b.remove();
    st.ph = null; st.pinned = false;
  }
  function update() {
    raf = 0; if (!st) return;
    if (st.pinned ? !st.ph.isConnected : !st.box.isConnected) { drop(); return; }
    const fs = document.documentElement.classList.contains("fs-lock"), hid = !st.sim.offsetParent;
    if (!PIN || st.off || fs || hid || innerHeight < 540) { unpin(); return; }
    const top = topEdge(), h = pinH(), ref = (st.pinned ? st.ph : st.box).getBoundingClientRect(), m = st.mk.getBoundingClientRect();
    // сцената е излязла нагоре, а картата на модела е на екрана и под лентата остава място за работа
    const want = ref.bottom < top + h * 0.45 && m.top < innerHeight - 140 && m.bottom > top + h + 160;
    if (want && !st.pinned) pin(top, h); else if (!want && st.pinned) unpin(); else if (st.pinned) place(top, h);
  }
  const sched = () => { if (!raf) raf = requestAnimationFrame(update); };

  addEventListener("scroll", sched, { passive: true });
  addEventListener("resize", sched);
  addEventListener("hashchange", () => { drop(); });
  let tm = 0, t0 = 0;                                  // симулациите пишат в DOM всеки кадър → не чакаме „тишина“ безкрайно
  const mo = new MutationObserver(() => { const now = Date.now(); if (!t0) t0 = now; clearTimeout(tm); const run = () => { t0 = 0; setup(); sched(); };
    if (now - t0 > 300) run(); else tm = setTimeout(run, 120); });
  const start = () => { const m = document.getElementById("main"); if (m) mo.observe(m, { childList: true, subtree: true }); setup(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.__zlab = { state: () => st, update };
})();
