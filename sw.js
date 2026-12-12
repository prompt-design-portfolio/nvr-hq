// Keeps the hub's own screens on the phone so it opens with no signal.
// Only the app itself is cached here, never data: data lives in the scrambled
// store. Shows the copy on the phone at once and fetches a fresh copy in the
// background, so an update arrives on the next open.
const CACHE = 'nvr-hq-shell-v33';
const SHELL = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'fonts/unbounded-latin.woff2',
  'icons/icon-192.png', 'icons/apple-touch-icon.png', 'vendor/js-yaml.mjs',
  'js/app.js', 'js/util.js', 'js/schema.js', 'js/record.js', 'js/vault.js', 'js/github.js', 'js/store.js', 'js/merge.js', 'js/version.js',
  'js/views/gate.js', 'js/views/today.js', 'js/views/crm.js', 'js/views/tasks.js', 'js/views/capture.js', 'js/views/more.js', 'js/views/products.js', 'js/views/guide.js', 'js/markdown.js', 'js/views/approvals.js', 'js/views/waitlist.js', 'js/views/drops.js', 'js/views/lab.js', 'js/views/briefings.js', 'js/views/library.js', 'js/library-search.js', 'js/views/scorecard.js', 'js/scorecard-core.js', 'js/mfg-core.js', 'js/views/mfg.js', 'js/views/money.js', 'js/views/orders.js', 'js/views/stock.js', 'js/views/muse.js', 'js/views/brief.js', 'js/crm-core.js', 'js/tour.js', 'js/views/prospecting.js', 'js/views/status.js', 'js/status-core.js', 'js/views/marketing.js', 'js/marketing-core.js', 'js/views/improve.js', 'js/improve-core.js', 'js/views/feedback.js', 'js/views/agents.js', 'js/views/meeting.js', 'js/meeting-core.js',
  'vendor/three.min.js'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Only the app's own files. Data requests (GitHub's API, or the test
  // stand-in under /api/) always go straight to the network, never the cache.
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  if (e.request.cache === 'no-store') return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const key = e.request.mode === 'navigate' ? 'index.html' : e.request;
    const hit = await cache.match(key, { ignoreSearch: true });
    const fresh = fetch(e.request).then(r => { if (r.ok) cache.put(key, r.clone()); return r; }).catch(() => hit);
    return hit || fresh;
  }));
});
