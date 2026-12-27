// Guarda la app en el teléfono para que abra aunque no haya señal (guardias en el hospital).
// - La página: primero internet (siempre la versión nueva); sin señal, la guardada.
// - Archivos de la app (js, css, íconos): llevan su versión en el nombre, se guardan la primera vez.
// - Supabase y DeepSeek (otro dominio): nunca se guardan aquí.
const CACHE = 'consultorio-v2';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // La página y todo lo que carga, para que la primera vez sin señal ya funcione
    const res = await fetch('./', { cache: 'no-store' });
    if (res.ok) {
      const html = await res.clone().text();
      await cache.put('./', res);
      const archivos = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map(m => m[1]);
      await Promise.all(archivos.map(a => cache.add(a).catch(() => {})));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.cache === 'no-store') return; // la revisión de versión nueva necesita la publicada, no la guardada

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const red = fetch(req).then(async (res) => {
        if (res.ok) await (await caches.open(CACHE)).put('./', res.clone());
        return res;
      });
      const guardado = await caches.match('./');
      if (!guardado) return red;
      // Con señal muy débil no se espera más de 4 s: se abre la guardada (la nueva queda para la próxima)
      const lento = new Promise(resolve => { setTimeout(() => resolve(guardado), 4000); });
      return Promise.race([red.catch(() => guardado), lento]);
    })());
    return;
  }

  event.respondWith((async () => {
    const guardado = await caches.match(req);
    if (guardado) return guardado;
    const res = await fetch(req);
    if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
    return res;
  })());
});
