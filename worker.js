/* Finanças na Estrada — service worker (offline + instalável + notificações) */
const PREFIX = "financas-na-estrada:" + self.registration.scope + ":";
const CACHE = PREFIX + "40.18.1";
const ARQUIVOS = [
  "./index.html",
  "./app.min.js",
  "./app.min.css",
  "./maskable-512-f40r6.png",
  "./assets/supabase.min.js",
  "./assets/591.supabase.js",
  "./assets/estrada.svg",
  "./assets/estrada-proposta.svg",
  "./assets/icons.svg",
  "./assets/google-g.svg",
  /* BANCOS */
  "./assets/dm.woff2",
  "./manifest.webmanifest",
  "./icon-192-f40r6.png",
  "./icon-512-f40r6.png",
  "./apple-touch-icon-f40r6.png",
  "./badge-96.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        c.addAll(ARQUIVOS.map((url) => new Request(url, { cache: "reload" }))),
      )
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((chaves) =>
        Promise.all(
          chaves
            .filter((k) => k.startsWith(PREFIX) && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (err) {
    d = {};
  }
  const titulo = d.titulo || "Finanças na Estrada";
  e.waitUntil(
    self.registration.showNotification(titulo, {
      body: d.texto || "",
      icon: "icon-192-f40r6.png",
      badge: "badge-96.png",
      data: { url: d.avisos ? "./?avisos" : d.url || "./", avisos: !!d.avisos },
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  // Revisão 14 (V9): só endereços dentro do próprio aplicativo.
  let destino = self.registration.scope;
  try {
    const pedido = new URL(
      (e.notification.data && e.notification.data.url) || "./",
      self.registration.scope,
    );
    if (pedido.href.startsWith(self.registration.scope)) destino = pedido.href;
  } catch {}
  e.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((cs) => {
        for (const c of cs) {
          if ("focus" in c && c.url.startsWith(self.registration.scope)) {
            if (e.notification.data?.avisos)
              c.postMessage({ tipo: "abrir-avisos" });
            return c.focus();
          }
        }
        return self.clients.openWindow(destino);
      }),
  );
});
// Nunca interceptar Supabase, OAuth, consultas privadas ou a vigia de versão.
const base = self.registration.scope;
const arquivos = new Set(ARQUIVOS.map((url) => new URL(url, base).href));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || !r.url.startsWith(base)) return;
  const url = new URL(r.url);
  url.search = "";
  if (url.href === base) url.pathname += "index.html";
  if (!arquivos.has(url.href)) return;
  e.respondWith(
    caches
      .open(CACHE)
      .then(async (cache) => (await cache.match(url.href)) || fetch(r)),
  );
});
