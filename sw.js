// Works offline: fresh files when there's a connection, saved copies when there isn't.
const CACHE = 'blp-16';
const FILES = ['./', 'index.html', 'css/style.css', 'js/ui.js', 'js/sim.js', 'js/events.js', 'js/data.js', 'js/family.js', 'js/places.js', 'js/place-events.js', 'js/goals.js', 'js/twists.js', 'js/temptations.js', 'js/chapter-events.js', 'js/variants.js', 'js/career.js', 'js/career-events.js', 'js/partner.js', 'js/partner-events.js', 'js/storylines.js', 'js/story-events.js', 'js/body.js', 'js/body-events.js', 'js/vices.js', 'js/vice-events.js', 'js/grudges.js', 'js/grudge-events.js', 'js/family-events.js', 'js/render.js', 'js/save.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('blp-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), saved = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!saved) return net;
    return Promise.race([net.catch(() => saved), new Promise(r => setTimeout(() => r(saved), 2500))]);
  })());
});
