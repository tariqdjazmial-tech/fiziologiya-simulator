/* PhysioNova — офлайн кеш (само за самостоятелния сайт/приложението, не за артефакта).
   Страницата: първо мрежата, при липса — кешът. Всичко останало (JS, модели, картинки, three.js от CDN):
   от кеша веднага, а във фона се обновява. VERSION се сменя при всяко публикуване (GitHub Actions). */
const VERSION = "dev", CACHE = "pn-" + VERSION, PRE = ["./", "index.html", "manifest.webmanifest", "img/app/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("pn-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url), same = u.origin === location.origin;
  if (!same && !/cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com/.test(u.host)) return;   // само собствените файлове и three.js
  if (r.mode === "navigate") { e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put("index.html", c)); return res; }).catch(() => caches.match("index.html"))); return; }
  e.respondWith(caches.open(CACHE).then(c => c.match(r, { ignoreSearch: same }).then(hit => {
    const net = fetch(r).then(res => { if (res && (res.ok || res.type === "opaque")) c.put(r, res.clone()); return res; }).catch(() => hit);
    if (hit) { e.waitUntil(net); return hit; } return net;
  })));
});
