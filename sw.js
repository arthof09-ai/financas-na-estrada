/* Finanças na Estrada — service worker (offline + instalável + notificações) */
const CACHE = "financas-na-estrada-v24";
const ARQUIVOS = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./badge-96.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(chaves.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = {}; }
  const titulo = d.titulo || "Finanças na Estrada";
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.texto || "",
    icon: "icon-192.png",
    badge: "badge-96.png",
    data: { url: d.url || "./" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const destino = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
      for (const c of cs) { if ("focus" in c) return c.focus(); }
      return self.clients.openWindow(destino);
    })
  );
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  // O ficheiro de versão NUNCA vem do cache: é ele que diz ao app se há
  // uma versão nova. Servir uma cópia velha desligava a vigia.
  if (e.request.url.includes("versao-app.json")) { e.respondWith(fetch(e.request)); return; }
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request).then(res => {
        const copia = res.clone();
        caches.open(CACHE).then(c => c.put("./index.html", copia)).catch(() => {});
        return res;
      }).catch(() => caches.match("./index.html"))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit =>
      hit ||
      fetch(e.request).then(res => {
        const copia = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copia)).catch(() => {});
        return res;
      }).catch(() => caches.match("./index.html"))
    )
  );
});
