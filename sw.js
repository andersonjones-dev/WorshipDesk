/* Offline cache. Bump VERSION on every release. */
const VERSION = 'worshipdesk-11';
const FILES = ["./", "index.html", "manifest.webmanifest", "/App-Kit/v1/kit.js", "css/app.css", "css/tokens.css", "js/app.js", "js/data.js", "js/book.js", "js/project.js", "js/extras.js", "js/follow.js", "js/chords.js", "js/cloud.js", "js/share.js", "config.js", "fonts/noto-sans-kannada-kannada-400-normal.woff2", "fonts/noto-sans-kannada-kannada-600-normal.woff2", "js/live.js", "js/music.js", "js/services.js", "js/songs.js", "js/store.js", "js/team.js", "js/ui.js", "fonts/geist-sans-latin-100-normal.woff2", "fonts/geist-sans-latin-200-normal.woff2", "fonts/geist-sans-latin-300-normal.woff2", "fonts/geist-sans-latin-400-normal.woff2", "fonts/geist-sans-latin-500-normal.woff2", "fonts/geist-sans-latin-600-normal.woff2", "fonts/geist-sans-latin-700-normal.woff2", "art/aurora.jpg", "art/dawn.jpg", "art/smoke.jpg", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache:'reload' }))))));
self.addEventListener('message', e => { if (e.data === 'skipWaiting' || (e.data && e.data.type === 'SKIP_WAITING')) self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('worshipdesk-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  /* Shared App-Kit: serve the saved copy, refresh it in the background. */
  if (url.pathname.startsWith('/App-Kit/')) {
    e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch:true }).then(hit => {
      const net = fetch(e.request, { cache:'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    })));
    return;
  }
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch:true }).then(hit => hit || fetch(e.request))));
});
