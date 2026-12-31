const cacheName = 'ward-shell-v1'
const shell = [
  './',
  'trial.html',
  'extras.js',
  'sort.html',
  'sort.js',
  'privacy.html',
  'trial.js',
  'qr.js',
  'home.js',
  'home.css',
  'journey.js',
  'journey.css',
  'icons.js',
  'font.woff2',
  'style.css',
  'ward-scene.js',
  'network.css',
  'network.js',
  'pulse.js',
  'supabase.js',
  'passkeys.js',
  'india.js',
  'icon.svg',
  'leaflet/leaflet.css',
  'leaflet/leaflet.js',
  'manifest.webmanifest',
  'app-192.png',
  'app-512.png',
]
const allowed = new Set(
  shell.map((file) => new URL(file, self.registration.scope).href),
)
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(cacheName)
      .then(async (cache) => {
        await cache.addAll(shell.filter((file) => file !== 'icons.js'))
        await cache.add('icons.js').catch(() => {})
      })
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(self.clients.claim()),
)
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || !allowed.has(req.url)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName)
      try {
        const res = await fetch(req)
        if (res.status >= 500) return (await cache.match(req)) || res
        if (res.ok) await cache.put(req, res.clone()).catch(() => {})
        return res
      } catch {
        return (await cache.match(req)) || Response.error()
      }
    })(),
  )
})
