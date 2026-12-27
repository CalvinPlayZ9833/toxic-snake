// Only for the copy that keeps its data on the device: newest pages when online, the last ones when not.
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open('pages').then(c => c.put(e.request, copy))); } return r; }).catch(async () => await caches.match(e.request, {ignoreSearch: true}) || Response.error()));
});
