// Makes the app work offline and delivers updates.
// Each time the app opens it is served instantly from the saved copy, then every
// file below is compared with the website. If anything changed, the saved copy is
// replaced and the app offers a refresh. There is no version number to bump.
// If you add a new file to the app, add it to this list.
const FILES = [
  './', 'styles.css', 'app.js', 'logic.js', 'constellations.js', 'dev.js', 'manifest.webmanifest', 'background.webp',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
];
// Named after this folder because all of one person's GitHub Pages sites share storage.
const CACHE = 'starlit:' + self.registration.scope;

const sameBytes = (a, b) => {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a), y = new Uint8Array(b);
  return x.every((v, i) => v === y[i]);
};

// Without this the browser may reuse its own in-memory copy after an update.
function alwaysAsk(res) {
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'no-cache');
  return new Response(res.body, { status: res.status, headers });
}

async function refresh() {
  const cache = await caches.open(CACHE);
  // All or nothing: if any file fails to load, keep the copy we have.
  const fresh = await Promise.all(FILES.map(async f => {
    const res = await fetch(f, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${f}: ${res.status}`);
    return res;
  }));
  let changed = false;
  for (let i = 0; i < FILES.length && !changed; i++) {
    const old = await cache.match(FILES[i]);
    changed = !old || !sameBytes(await old.arrayBuffer(), await fresh[i].clone().arrayBuffer());
  }
  if (changed) await Promise.all(FILES.map((f, i) => cache.put(f, alwaysAsk(fresh[i]))));
  return changed;
}

self.addEventListener('install', e => e.waitUntil(refresh().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('message', e => {
  if (e.data !== 'check-for-update') return;
  e.waitUntil(refresh()
    .then(changed => changed && e.source.postMessage('update-ready'))
    .catch(() => {})); // offline: try again next time
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const wanted = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(wanted, { ignoreSearch: true }))
    .then(hit => hit || fetch(e.request)));
});
