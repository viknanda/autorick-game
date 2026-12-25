// Keeps a copy of the game so that it opens without a connection.
// The page, its code and its styles come from the network whenever there is one, so an update never
// mixes with older files. The big files that rarely change come from the copy, and are refreshed for next time.
// When you add a file to the game, add it to FILES.
const CACHE = 'autorick-v2';
const FILES = [
  './',
  'style.css',
  'manifest.json',
  'js/arch.js',
  'js/bars.js',
  'js/cities.js',
  'js/core.js',
  'js/garage.js',
  'js/landmarks.js',
  'js/looks.js',
  'js/main.js',
  'js/models.js',
  'js/phone.js',
  'js/riders.js',
  'js/sim.js',
  'js/sound.js',
  'js/stage.js',
  'js/street.js',
  'js/tilt.js',
  'js/world.js',
  'vendor/BufferGeometryUtils.js',
  'vendor/RoundedBoxGeometry.js',
  'vendor/three.min.js',
  'fonts/baloo-bengali.woff2',
  'fonts/baloo-devanagari.woff2',
  'fonts/baloo-kannada.woff2',
  'fonts/baloo-latin-ext.woff2',
  'fonts/baloo-latin.woff2',
  'fonts/baloo-tamil.woff2',
  'fonts/bungee-latin-ext.woff2',
  'fonts/bungee-latin.woff2',
  'fonts/eczar-latin.woff2',
  'fonts/eczar-rupee.woff2',
  'fonts/names-bengali.woff2',
  'fonts/names-devanagari.woff2',
  'fonts/names-kannada.woff2',
  'fonts/names-tamil.woff2',
  'fonts/rozha-latin.woff2',
  'fonts/rozha-rupee.woff2',
  'fonts/shrikhand-latin.woff2',
  'audio/groove.wav',
  'audio/silence.wav',
  'audio/title.mp3',
  'assets/autorick-180.png',
  'assets/autorick-192.png',
];
const BIG = /\/(vendor|fonts|audio|assets)\//;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('autorick-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || e.request.headers.has('range')) return;
  const page = e.request.mode === 'navigate',
    saved = () => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (page && !url.pathname.includes('/classic/') ? caches.match('./') : undefined)),
    fresh = () =>
      fetch(e.request, { cache: 'no-cache' }).then((r) => {
        if (r.status === 200) {
          const copy = r.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
        }
        return r;
      });
  if (!BIG.test(url.pathname)) return e.respondWith(fresh().catch(() => saved().then((r) => r || Response.error())));
  e.respondWith(
    saved().then((r) => {
      const next = fresh();
      if (r) next.catch(() => {});
      return r || next;
    }),
  );
});
