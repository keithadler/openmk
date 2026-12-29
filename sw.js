// OpenMK (GPL-3.0). Bump the version when changing shell assets.
// Scope cache names to this installation on shared GitHub Pages origins.
const prefix = 'openmk:' + self.registration.scope + ':';
const cacheName = prefix + '2';
const files = [
  './', 'index.html', 'app.webmanifest', 'icon-192.png', 'icon-512.png',
  'css/style.css', 'vendor/webaudio-controls.js',
  'js/main.js', 'js/inputs.js', 'js/presets.js', 'js/knob.js', 'js/midi-player.js',
  'js/rom-loader.js', 'js/ep-processor.js', 'js/rdpiano.wasm', 'js/chord-detect.js', 'js/ui-fx.js',
  'midi/bach-prelude-c.mid', 'midi/entertainer.mid', 'midi/gymnopedie1.mid',
  'midi/maple-leaf-rag.mid', 'midi/prelude-a-major.mid', 'midi/prelude-e-minor.mid',
  'midi/raindrop-prelude.mid', 'midi/solace.mid'
];
const assets = new Set(files.map(file => new URL(file, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...assets].map(url => new Request(url, {cache: 'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !assets.has(event.request.url)) return;
  event.respondWith(caches.open(cacheName).then(async cache =>
    await cache.match(event.request) || fetch(event.request)));
});
