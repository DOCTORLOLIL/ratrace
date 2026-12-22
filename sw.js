/* Offline support for the web app: the game files are saved on the phone and used when there is no internet.
   Server calls (Supabase, Shabbat times) always go to the network. Raise VER after changing the file list. */
const VER = 'rr-v10';
const FILES = ['/', '/index.html', '/play.html', '/shabbat.js', '/content/base.js', '/content/texts.js', '/content/versions.js', '/engine.js', '/wheel.js', '/ft.js', '/score.js', '/net.js', '/scene3d.js', '/vendor/three/three.module.min.js', '/vendor/three/jsm/environments/RoomEnvironment.js', '/vendor/three/jsm/loaders/FBXLoader.js', '/vendor/three/jsm/curves/NURBSCurve.js', '/vendor/three/jsm/curves/NURBSUtils.js', '/vendor/three/jsm/libs/fflate.module.js', '/vendor/three/jsm/utils/SkeletonUtils.js', '/assets/mouse/mouse.fbx', '/assets/mouse/diffuse.jpg', '/assets/mouse/roughness.jpg', '/assets/mouse/bump.jpg', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png', '/icons/apple-touch-icon.png', '/icons/favicon-32.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VER).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // always the newest from the network; the saved copy only when offline
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(VER).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(h => h || (e.request.mode === 'navigate' ? caches.match('/play.html') : undefined))));
});
