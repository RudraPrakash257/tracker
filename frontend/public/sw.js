const CACHE = 'tracker-v2'
const ASSETS = ['/', '/index.html']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)))
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
  ))
  self.clients.claim()
})

self.addEventListener('fetch', (e) => {
  // Network-first for API calls
  if (e.request.url.includes('/api/')) {
    e.respondWith(
      fetch(e.request).catch(() => new Response(JSON.stringify({ error: 'Offline' }), {
        headers: { 'Content-Type': 'application/json' }, status: 503,
      }))
    )
    return
  }
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return
  // Network-first, so a new version shows up at once; the saved copy is for offline use
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone()
      if (res.ok) caches.open(CACHE).then((c) => c.put(e.request, copy))
      return res
    }).catch(async () => (await caches.match(e.request)) ?? (await caches.match('/')) ?? Response.error())
  )
})
