/* Service worker: deixa o app funcionando offline. Ao publicar uma nova versão, aumente o número em CACHE. */
const CACHE = 'financas-v2';
const ARQUIVOS = [
  './',
  './index.html',
  './styles.css',
  './core.js',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((chaves) => Promise.all(chaves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Responde do cache na hora e atualiza o cache em segundo plano (vale na próxima abertura).
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const chave = req.mode === 'navigate' ? './index.html' : req;

  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const emCache = await cache.match(chave, { ignoreSearch: true });
      const daRede = fetch(req)
        .then((resp) => {
          if (resp && resp.ok) cache.put(chave, resp.clone());
          return resp;
        })
        .catch(() => null);
      if (emCache) {
        e.waitUntil(daRede);
        return emCache;
      }
      return (await daRede) || new Response('Sem conexão', { status: 503 });
    })
  );
});
