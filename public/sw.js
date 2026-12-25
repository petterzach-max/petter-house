// Service worker: keeps the app itself on the phone so it opens with no signal. Family data is handled in store.js.
const VERSION = 'v10';
const SHELL = `shell-${VERSION}`;
const FILES = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/store.js', 'js/ui.js', 'js/food.js', 'js/film.js',
  'js/views/today.js', 'js/views/kitchen.js', 'js/views/family.js', 'js/views/us.js', 'js/views/plans.js', 'js/views/settings.js',
  'vendor/supabase/supabase.js', 'vendor/fonts/nunito-sans-latin-wght-normal.woff2', 'vendor/fonts/fraunces-latin-wght-normal.woff2',
  'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('shell-') && k !== SHELL) await caches.delete(k);
  await self.clients.claim();
})()));
let slowAt = 0; // after one slow file, use the saved copies for a while instead of waiting on each one
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  // Newest version first; the saved copy when there's no signal or the network is very slow.
  e.respondWith((async () => {
    const saved = async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined);
    const net = fetch(e.request, { cache: 'no-cache' }).then(async (res) => { if (res.ok) await (await caches.open(SHELL)).put(e.request, res.clone()); return res; });
    if (Date.now() - slowAt < 20000) { const hit = await saved(); if (hit) { net.catch(() => {}); return hit; } }
    let timer; const slow = new Promise((r, x) => { timer = setTimeout(() => { slowAt = Date.now(); x(new Error('slow')); }, 4000); });
    try { return await Promise.race([net, slow]); }
    catch { return (await saved()) || net.catch(() => Response.error()); }
    finally { clearTimeout(timer); }
  })());
});
