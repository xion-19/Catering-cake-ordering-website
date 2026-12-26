// Network first, so customers always get the newest site; the saved copy is only used offline.
const CACHE = 'timas-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // never touches Supabase
  const key = url.origin + url.pathname;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); }
    return res;
  }).catch(() => caches.match(key).then(r => r || Response.error())));
});
