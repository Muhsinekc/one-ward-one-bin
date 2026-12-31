const cacheName = 'ward-shell-v1'
const shell = [
  './',
  'trial.html',
  'shift.html',
  'shift.css',
  'shift.js',
  'device.js',
  'community.js',
  'atlas-model.js',
  'atlas.js',
  'explorer.js',
  'areas/india.json',
  'atlas.css',
  'ward-logo.svg',
  'places/index.json',
  'sort-guide.js',
  'community.css',
  'cleanup.webp',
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
  if (req.method !== 'GET' || !allowed.has(req.url.split('#')[0])) return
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

self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('One Ward One Bin', {
      body: 'Open Alerts to see a ward update.',
      icon: 'app-192.png',
      tag: 'ward-update',
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.openWindow(new URL('./#alerts', self.registration.scope).href),
  )
})
