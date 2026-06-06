// Base Camp Service Worker — Cache-first for assets, network-first for API
const CACHE_NAME = 'basecamp-v3'
const STATIC_ASSETS = [
  '/',
  '/index.html',
]

// Install — cache the shell
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS))
  )
  self.skipWaiting()
})

// Activate — clean up old caches
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  )
  self.clients.claim()
})

// Fetch strategy
self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)

  // Skip dev server files from intercept
  const isViteDev = url.pathname.startsWith('/@') || 
                    url.pathname.startsWith('/src/') || 
                    url.pathname.startsWith('/node_modules/') || 
                    url.search.includes('?import') ||
                    url.search.includes('?t=') ||
                    url.search.includes('?v=') ||
                    url.search.includes('?commonjs')
  if (isViteDev) return

  // Skip non-GET requests entirely
  if (request.method !== 'GET') return

  // Skip extension URLs, devtools, etc.
  if (!url.protocol.startsWith('http')) return

  // API routes — network first, fall back to cache
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(
      fetch(request)
        .then(res => {
          // Cache successful GET API responses
          const clone = res.clone()
          caches.open(CACHE_NAME).then(cache => cache.put(request, clone))
          return res
        })
        .catch(() => caches.match(request))
    )
    return
  }

  // Navigation requests — network first, fall back to cache
  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request)
        .then(res => {
          if (res.ok) {
            const clone = res.clone()
            caches.open(CACHE_NAME).then(cache => cache.put(request, clone))
          }
          return res
        })
        .catch(() => caches.match('/index.html') || caches.match(request))
    )
    return
  }

  // Static assets — cache first, network fallback
  e.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached
      return fetch(request).then(res => {
        if (res.ok) {
          const clone = res.clone()
          caches.open(CACHE_NAME).then(cache => cache.put(request, clone))
        }
        return res
      }).catch(() => {
        // Fallback to index if needed
        return caches.match('/index.html')
      })
    })
  )
})

