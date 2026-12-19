/* ===== Търсене: речник (#gq) и конспект (#navq) =====
   Зарежда се след shell.js и i18n.js (преди sections/index.js).
   zNorm(s)        — общ нормализатор: без HTML, малки букви, ⁺₂² → + 2 2, еднакво изглеждащи кирилски и латински букви
                     се приравняват („К+“ на кирилица намира „K⁺“), без кавички и излишни интервали.
   Речник          — подреждане по уместност (точно име → начало на име → дума в името → в описанието), маркиране на
                     съвпаденията, брояч; търси и по английското име на термина.
   zNavSearch(q)   — ползва се от buildNav (shell.js): заглавие и раздел → увод, „Запомни“ и подзаглавия на теорията →
                     целия текст на теорията (само ако по-горните нива не намерят нищо). */
(function () {
  "use strict";
  const SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-",
    "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9", "₊": "+", "₋": "-", "−": "-", "–": "-", "—": "-" };
  const FOLD = { "а": "a", "в": "b", "е": "e", "к": "k", "м": "m", "н": "h", "о": "o", "р": "p", "с": "c", "т": "t", "у": "y", "х": "x", "ё": "e" };
  const REV = {};                                    // нормализиран знак → изходните знаци (за маркирането)
  for (const k in SUP) (REV[SUP[k]] = REV[SUP[k]] || []).push(k);
  for (const k in FOLD) (REV[FOLD[k]] = REV[FOLD[k]] || []).push(k);

  function zNorm(s) {
    return String(s == null ? "" : s)
      .replace(/<\/?su[bp][^>]*>/gi, "").replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ").replace(/&(?:amp|lt|gt|quot|shy);/gi, " ").replace(/[­​-‍]/g, "")
      .toLowerCase()
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻₀₁₂₃₄₅₆₇₈₉₊₋−–—]/g, c => SUP[c])
      .replace(/[авекмнорстухё]/g, c => FOLD[c])
      .replace(/[„“”"«»'’`]/g, "").replace(/\s+/g, " ").trim();
  }
  const WORD = /[0-9a-zа-яѝ]/;
  function wordStart(h, q) {                         // q започва дума в h
    let i = h.indexOf(q);
    while (i >= 0) { if (i === 0 || !WORD.test(h[i - 1])) return true; i = h.indexOf(q, i + 1); }
    return false;
  }
  function rxOf(tok) {                               // регулярен израз върху суровия текст за нормализирана дума
    return tok.split("").map(c => {
      if (c === " ") return "\\s+";
      const esc = c.replace(/[.*+?^${}()|[\]\\\-]/g, "\\$&"), alt = (REV[c] || []).join("");
      return alt ? "[" + esc + alt + "]" : esc;
    }).join("");
  }
  function highlight(root, toks, maxRows) {
    const src = toks.filter(Boolean).sort((a, b) => b.length - a.length).map(rxOf).join("|");
    if (!src) return;
    let rx; try { rx = new RegExp(src, "gi"); } catch (e) { return; }
    const rows = root.children;
    for (let i = 0; i < rows.length && i < maxRows; i++) {
      const tw = document.createTreeWalker(rows[i], NodeFilter.SHOW_TEXT), nodes = []; let n;
      while ((n = tw.nextNode())) nodes.push(n);
      nodes.forEach(t => {
        const s = t.nodeValue; rx.lastIndex = 0; let m, last = 0, frag = null;
        while ((m = rx.exec(s))) {
          if (!m[0]) { rx.lastIndex++; continue; }
          frag = frag || document.createDocumentFragment();
          if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
          const k = document.createElement("mark"); k.className = "zhl"; k.textContent = m[0]; frag.appendChild(k);
          last = m.index + m[0].length;
        }
        if (frag) { if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last))); t.parentNode.replaceChild(frag, t); }
      });
    }
  }
  const plain = s => String(s).replace(/<[^>]+>/g, "");

  // ---------- речник ----------
  function glItems() {
    const D = window.__EN || {};
    return GL.map(g => { const en = D[g.t]; return { g, names: [zNorm(g.t), en && en !== g.t ? zNorm(en) : ""], nd: zNorm(g.d) }; });
  }
  function glScore(it, q, toks) {
    let best = 9;
    for (const n of it.names) {
      if (!n) continue;
      const s = n === q ? 0 : n.startsWith(q) ? 1 : wordStart(n, q) ? 2 : n.includes(q) ? 3 : (toks.length > 1 && toks.every(t => n.includes(t))) ? 4 : 9;
      if (s < best) best = s;
    }
    if (best < 9) return best;
    if (wordStart(it.nd, q)) return 5;
    if (it.nd.includes(q)) return 6;
    if (toks.length > 1) { const all = it.names.join(" ") + " " + it.nd; if (toks.every(t => all.includes(t))) return 7; }
    return -1;
  }
  // студентът пише „калий“, а термините са с „K⁺“: разширяваме заявката (само по име на термин)
  const SYN = [["калий", "k+"], ["натрий", "na+"], ["калций", "ca2+"], ["хлор", "cl-"], ["магнезий", "mg2+"], ["бикарбонат", "hco3-"], ["протон", "h+"], ["водороден йон", "h+"],
    ["кислород", "o2"], ["въглероден диоксид", "co2"], ["potassium", "k+"], ["sodium", "na+"], ["calcium", "ca2+"], ["chloride", "cl-"], ["magnesium", "mg2+"],
    ["bicarbonate", "hco3-"], ["proton", "h+"], ["oxygen", "o2"], ["carbon dioxide", "co2"]].map(p => [zNorm(p[0]), p[1]]);
  function synOf(q) { if (q.length < 4) return ""; for (const p of SYN) if (p[0].startsWith(q) || q.startsWith(p[0])) return p[1]; return ""; }
  function glPass(items, q) {
    const toks = q.split(" "), alt = synOf(q); let sc = [];
    for (const it of items) {
      let s = glScore(it, q, toks);
      if (alt) { let a = 9; for (const n of it.names) if (n && n.includes(alt)) a = Math.min(a, wordStart(n, alt) ? 2.5 : 3.5); if (a < 9 && (s < 0 || a < s)) s = a; }
      if (s >= 0) sc.push([s, it]);
    }
    if (q.length < 3) {                              // 1–2 знака: само по име (начало на дума → навсякъде в името); ако няма — дума в описанието
      const a = sc.filter(r => r[0] <= 2), b = sc.filter(r => r[0] <= 3);
      sc = a.length ? a : b.length ? b : sc.filter(r => r[0] === 5);
    }
    sc.sort((a, b) => a[0] - b[0]);                  // стабилно: вътре в едно ниво остава азбучният ред
    return { q, toks: alt ? toks.concat(alt) : toks, res: sc.map(r => r[1]) };
  }
  // без резултат при дълга дума: пробва без окончанието („бъбреци“ → „бъбрец“ → „бъбре“; „хормоните“ → „хормон“)
  function stems(q) { const o = [q]; if (q.length >= 5) o.push(q.slice(0, -1)); if (q.length >= 7) o.push(q.slice(0, -2)); if (q.length >= 9) o.push(q.slice(0, -3)); return o; }
  function glSearch(items, raw) {
    const q = zNorm(raw); if (!q) return { q, toks: [], res: items };
    let r = null; for (const s of stems(q)) { r = glPass(items, s); if (r.res.length) break; }
    return r;
  }
  window.zGlossCount = raw => { try { return zNorm(raw) ? glSearch(glItems(), raw).res.length : 0; } catch (e) { return 0; } };

  function viewGlossary(main) {
    const TT = window.T || (x => x), lang = window.PHYS_LANG === "en" ? "en" : "bg";
    main.innerHTML = `<h2>Речник на термините</h2><p class="lead">Обяснения на понятията, използвани в симулаторите. Стойностите са по Guyton & Hall, Textbook of Medical Physiology.</p>
  <div class="gsearch"><input id="gq" type="search" enterkeyhint="search" placeholder="Търси термин…" aria-label="Търси термин…" aria-controls="gll" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><span id="gcnt" class="gcnt" role="status" aria-live="polite"></span></div><div id="gll" class="card"></div>`;
    const items = glItems().sort((a, b) => plain(a.g.t).localeCompare(plain(b.g.t), lang));
    const box = main.querySelector("#gll"), inp = main.querySelector("#gq"), cnt = main.querySelector("#gcnt");
    const render = raw => {
      const { q, toks, res } = glSearch(items, raw);
      box.innerHTML = res.map(it => `<div class="gli"><b>${it.g.t}</b><div>${it.g.d}</div></div>`).join("") ||
        `<div class="small gnone">${TT("Няма термин, който съдържа")} „${escH(String(raw).trim())}“. ${TT("Опитай с по-кратка дума или с друго изписване.")}</div>`;
      cnt.textContent = q && res.length ? TT(res.length + (res.length === 1 ? " термин" : " термина")) : "";
      if (q && res.length) highlight(box, toks.length > 1 ? toks.concat(q) : [q], 80);
    };
    let tm = 0;
    inp.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(() => { render(inp.value); if (window.scrollY > 260) window.scrollTo(0, 0); }, 90); });
    inp.addEventListener("keydown", e => { if (e.key === "Enter") inp.blur(); });      // на телефон: прибира клавиатурата
    const q0 = window.__glQ || ""; window.__glQ = ""; if (q0) inp.value = q0;
    render(q0); window.onresize = null;
  }

  // ---------- конспект ----------
  const HAY = {};                                     // id → {key, title, mid, body}
  // общи подзаглавия („Цел“, „Норма“, „Регулация“…) са във всеки урок и не казват нищо за темата
  let HDF = null, HDFn = -1;
  function headDF() {
    if (typeof BOOK === "undefined") return {};
    const ks = Object.keys(BOOK); if (HDF && HDFn === ks.length) return HDF;
    HDF = {}; HDFn = ks.length;
    ks.forEach(k => { const seen = {}; (BOOK[k].secs || []).forEach(s => { const h = zNorm(s.h || ""); if (h && !seen[h]) { seen[h] = 1; HDF[h] = (HDF[h] || 0) + 1; } }); });
    for (const k in HAY) delete HAY[k];
    return HDF;
  }
  function navHay(it, sec) {
    const df = headDF(), D = window.__EN || {}, b = (typeof BOOK !== "undefined" && BOOK[it.id]) || null, key = (b ? 1 : 0) + ":" + it.t;
    let h = HAY[it.id]; if (h && h.key === key) return h;
    const mn = typeof MOD_NAMES !== "undefined" && MOD_NAMES[it.id] || "";
    const title = zNorm([it.t, D[it.t] || "", mn, D[mn] || ""].join(" "));
    let mid = "", body = "";
    if (b) {                                          // на английски теорията се превежда при показване → търсим в превода
      const tr = window.PHYS_LANG === "en" && window.T ? x => (x ? window.T(x) : "") : x => x || "";
      mid = zNorm([tr(b.title), tr(b.adv), tr(b.lead), (b.key || []).map(tr).join(" "), (b.secs || []).filter(s => (df[zNorm(s.h || "")] || 0) < 4).map(s => tr(s.h)).join(" ")].join(" "));
      body = zNorm((b.secs || []).map(s => tr(s.html) + " " + tr(s.cap)).join(" "));
    }
    return (HAY[it.id] = { key, title, mid, body });
  }
  // думи, с които студентът търси цял раздел, а ги няма в името му
  const SEC_KW = {
    I: "клетка мембрана неврон нерв йони канали синапс възбудимост cell membrane neuron nerve ion channel synapse",
    II: "мускул мускули съкращение саркомер muscle contraction sarcomere",
    III: "кръв хемоглобин еритроцити съсирване хемостаза blood hemoglobin clotting",
    IV: "сърце сърцето сърдечен кръвообращение съдове налягане хемодинамика кардио heart cardiac circulation vessels pressure",
    V: "бял дроб бели дробове белодробен вентилация респираторна lung lungs pulmonary breathing respiration",
    VI: "бъбрек бъбреци нефрон урина отделителна kidney renal nephron urine",
    VII: "ацидоза алкалоза буфери ph acidosis alkalosis buffers",
    VIII: "стомах черва черен дроб панкреас стомашно-чревен гастро stomach gut intestine digestion",
    IX: "метаболизъм енергия температура треска metabolism energy temperature fever",
    X: "хормон хормони жлези щитовидна надбъбрек хипофиза hormone hormones glands thyroid adrenal pituitary",
    XI: "сетива зрение слух вкус обоняние око ухо senses vision hearing eye ear",
    XII: "мозък главен мозък нервна система рефлекси автономна симпатикус brain nervous system reflex autonomic"
  };
  const SEC_KWN = {}, SEC_KWW = {}; for (const k in SEC_KW) { SEC_KWN[k] = zNorm(SEC_KW[k]); SEC_KWW[k] = SEC_KWN[k].split(" ").filter(w => w.length >= 4); }
  window.zNavSearch = function (raw) {
    const q0 = zNorm(raw); if (!q0 || typeof SYLLABUS === "undefined") return null;
    let r = null; for (const s of stems(q0)) { r = navPass(s); if (r.n) break; }
    return r;
  };
  function navPass(q) {
    const D = window.__EN || {}, rank = {}, secHit = {}; let n1 = 0, n2 = 0;
    SYLLABUS.forEach(sec => {
      secHit[sec.id] = zNorm(sec.name + " " + (D[sec.name] || "")).includes(q) || (q.length >= 3 && wordStart(SEC_KWN[sec.id] || "", q)) ||
        (q.length >= 4 && (SEC_KWW[sec.id] || []).some(w => q.startsWith(w)));   // „мускулите“ → „мускули“
      sec.items.forEach(it => {
        const h = navHay(it, sec);
        let r = h.title.includes(q) ? (wordStart(h.title, q) ? 0 : 1) : secHit[sec.id] ? 2 : 9;
        if (r === 9 && q.length >= 3) r = wordStart(h.mid, q) ? 3 : wordStart(h.body, q) ? 5 : 9;
        rank[it.id] = r; if (r <= 2) n1++; else if (r === 3) n2++;
      });
    });
    const lim = n1 + n2 > 0 ? 3 : 5;                  // целият текст на теорията — само ако иначе няма нищо
    let n = 0; for (const k in rank) if (rank[k] <= lim) n++;
    return { q, n, sec: sec => !!secHit[sec.id], item: it => rank[it.id] <= lim, rank: it => rank[it.id] };
  }
  window.zNorm = zNorm;

  // връзка „виж в речника“ под резултатите на конспекта
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a.navgl"); if (!a) return;
    window.__glQ = a.getAttribute("data-q") || "";
    if (location.hash.slice(1) === "glossary") {
      e.preventDefault();
      try { VIEWS.glossary(document.getElementById("main")); if (typeof wideNav === "function" && !wideNav()) setNav(false); window.scrollTo(0, 0); } catch (err) { console.error(err); }
    }
  });

  const st = document.createElement("style"); st.id = "zsearch-css";
  st.textContent = `
.gsearch{position:sticky;top:calc(var(--barH,56px) + 8px);z-index:6;margin-bottom:10px}
.gsearch input{width:100%;min-height:46px;padding:10px 104px 10px 14px;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:inherit;font-size:16px;box-shadow:0 6px 18px rgba(29,29,31,.08)}
.gsearch input:focus{outline:0;border-color:var(--pri);box-shadow:0 0 0 3px color-mix(in srgb,var(--pri) 18%,transparent),0 6px 18px rgba(29,29,31,.08)}
.gcnt{position:absolute;right:14px;top:50%;transform:translateY(-50%);font-size:13px;color:var(--muted);pointer-events:none;white-space:nowrap}
#gll .gli{padding:10px 0;border-bottom:1px solid var(--line)}#gll .gli:last-child{border-bottom:0}
#gll .gli>div{font-size:14.5px;margin-top:3px;line-height:1.5}
#gll .gnone{padding:14px 0}
mark.zhl{background:color-mix(in srgb,var(--pri) 16%,transparent);color:inherit;border-radius:3px;padding:0 1px;box-shadow:inset 0 -2px 0 color-mix(in srgb,var(--pri) 55%,transparent)}
#navlist a.navgl{display:flex;align-items:center;gap:8px;margin:10px 4px 4px;padding:11px 12px;min-height:44px;border-radius:10px;background:var(--chip);color:var(--ink);font-weight:600;font-size:14px;text-decoration:none}
#navlist a.navgl b{color:var(--pri);font-weight:700}
@media(max-width:700px){.gcnt{font-size:12px}.gsearch input{padding-right:96px}}`;
  document.head.appendChild(st);

  Object.assign(window.__EN = window.__EN || {}, {
    "# термина": "# terms", "# термин": "# term",
    "Няма термин, който съдържа": "No term contains",
    "Опитай с по-кратка дума или с друго изписване.": "Try a shorter word or a different spelling.",
    "Виж в речника:": "See in the glossary:",
    "термин": "term", "термина": "terms",
  });

  try {
    VIEWS.glossary = viewGlossary;
    if (location.hash.slice(1) === "glossary" && document.getElementById("gq")) viewGlossary(document.getElementById("main"));
  } catch (e) { console.error(e); }
})();
