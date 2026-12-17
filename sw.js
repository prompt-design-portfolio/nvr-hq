// Keeps the hub's own screens on the phone so it opens with no signal.
// Only the app itself is cached here, never data: data lives in the scrambled
// store. Shows the copy on the phone at once and fetches a fresh copy in the
// background, so an update arrives on the next open.
const CACHE = 'nvr-hq-shell-v47';
const SHELL = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'fonts/unbounded-latin.woff2',
  'icons/icon-192.png', 'icons/apple-touch-icon.png', 'vendor/js-yaml.mjs',
  'js/start-guard.js', 'js/app.js', 'js/util.js', 'js/schema.js', 'js/record.js', 'js/vault.js', 'js/github.js', 'js/store.js', 'js/merge.js', 'js/version.js',
  'js/views/gate.js', 'js/views/today.js', 'js/views/crm.js', 'js/views/tasks.js', 'js/views/capture.js', 'js/views/more.js', 'js/views/products.js', 'js/views/guide.js', 'js/markdown.js', 'js/views/approvals.js', 'js/views/waitlist.js', 'js/views/drops.js', 'js/views/lab.js', 'js/views/briefings.js', 'js/views/library.js', 'js/library-search.js', 'js/views/scorecard.js', 'js/scorecard-core.js', 'js/mfg-core.js', 'js/views/mfg.js', 'js/views/money.js', 'js/views/orders.js', 'js/views/stock.js', 'js/views/muse.js', 'js/views/brief.js', 'js/crm-core.js', 'js/tour.js', 'js/views/prospecting.js', 'js/views/status.js', 'js/status-core.js', 'js/views/marketing.js', 'js/marketing-core.js', 'js/views/improve.js', 'js/improve-core.js', 'js/views/feedback.js', 'js/views/agents.js', 'js/views/meeting.js', 'js/meeting-core.js', 'js/update.js', 'js/landed-core.js', 'js/views/landed.js',
  'js/views/bay.js', 'js/season-core.js', 'js/show-core.js', 'js/views/show.js', 'js/mileage-core.js', 'js/views/mileage.js', 'js/alerts-core.js', 'js/alerts.js', 'js/push.js', 'js/push-config.js', 'js/seal.js', 'js/batch-core.js', 'js/views/batches.js', 'js/vendor/qrcode.mjs', 'js/search-core.js', 'js/views/search.js', 'js/since-core.js',
  'vendor/three.min.js'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Something shared into the app from another app (Android): kept for a moment
// in a separate cache, then the app opens Quick capture with it and deletes
// it. Nothing is sent anywhere from here.
// An alert sent while the app is closed (tools/push-alerts.mjs). Its text is
// a count and a type only; the phone shows it as it came.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch {}
  const text = typeof d.text === 'string' && /^NVR HQ: [\w ,.'-]{1,80}$/.test(d.text) ? d.text : 'NVR HQ: something needs a look';
  const route = typeof d.route === 'string' && /^#\/[a-z-]+$/.test(d.route) ? d.route : '#/today';
  const jobs = [self.registration.showNotification(text, { tag: `nvr-${String(d.type || 'alert').replace(/[^a-z]/g, '')}`, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { route } })];
  if (d.type === 'approvals' && Number.isInteger(d.count) && self.navigator && self.navigator.setAppBadge) jobs.push(self.navigator.setAppBadge(d.count).catch(() => {}));
  e.waitUntil(Promise.all(jobs));
});
// Tapping an alert opens NVR HQ on the screen it is about.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const route = (e.notification.data && e.notification.data.route) || '#/today';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.registration.scope));
    if (open) { open.navigate(self.registration.scope + route).catch(() => {}); return open.focus(); }
    return self.clients.openWindow(self.registration.scope + route);
  }));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const form = await e.request.formData();
        const box = await caches.open('nvr-share-inbox');
        const text = ['title', 'text', 'url'].map(k => String(form.get(k) || '').trim()).filter(Boolean);
        await box.put('shared.json', new Response(JSON.stringify({ text: [...new Set(text)].join('\n'), at: Date.now() })));
        const f = form.getAll('photo').find(x => x && typeof x === 'object' && x.size);
        if (f) await box.put('shared-photo', new Response(f, { headers: { 'Content-Type': f.type || 'image/jpeg' } }));
        else await box.delete('shared-photo');
      } catch {}
      return Response.redirect(new URL('./#/do/share', self.registration.scope).href, 303);
    })());
    return;
  }
  // Only the app's own files. Data requests (GitHub's API, or the test
  // stand-in under /api/) always go straight to the network, never the cache.
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  // The public Bay report page beside the hub keeps its own files.
  if (url.pathname.includes('/nvr-bay/')) return;
  // The update check must reach the live site, never this phone's copy.
  if (e.request.cache === 'no-store' || url.searchParams.has('check')) return;
  // The background refresh is kept alive with waitUntil, so a fixed file is
  // always saved for the next open even when the copy shown came from the cache.
  let done;
  e.waitUntil(new Promise(r => { done = r; }));
  e.respondWith(caches.open(CACHE).then(async cache => {
    const key = e.request.mode === 'navigate' ? 'index.html' : e.request;
    const hit = await cache.match(key, { ignoreSearch: true });
    const fresh = fetch(e.request).then(async r => { if (r.ok) await cache.put(key, r.clone()); return r; }).catch(() => hit);
    fresh.finally(done);
    return hit || fresh;
  }).catch(err => { done(); throw err; }));
});
