const BASE = '/api'

// ─── TTL Cache ──────────────────────────────────────────────────────────────
// GET requests are cached; mutations auto-invalidate matching keys.
const _cache = new Map()          // key → { data, ts }
const TTL_MS = 45_000             // 45 s default freshness

function _cacheGet(key) {
  const entry = _cache.get(key)
  if (!entry) return null
  if (Date.now() - entry.ts > TTL_MS) { _cache.delete(key); return null }
  return entry.data
}

function _cacheSet(key, data) { _cache.set(key, { data, ts: Date.now() }) }

export function invalidateCache(...prefixes) {
  for (const [key] of _cache) {
    if (!prefixes.length || prefixes.some(p => key.startsWith(p))) _cache.delete(key)
  }
}

// ─── Core fetch helpers ─────────────────────────────────────────────────────
export function getToken() { return localStorage.getItem('dashboard_token') }

function isOfflineError(err) {
  if (!navigator.onLine) return true
  const msg = err?.message || ''
  return msg.includes('Failed to fetch') ||
         msg.includes('NetworkError') ||
         msg.includes('fetch') && err instanceof TypeError
}

function getOfflineQueue() {
  try {
    return JSON.parse(localStorage.getItem('basecamp_offline_queue') || '[]')
  } catch (_) {
    return []
  }
}

function enqueue(item) {
  const queue = getOfflineQueue()
  queue.push(item)
  localStorage.setItem('basecamp_offline_queue', JSON.stringify(queue))
}

async function getCachedData(path) {
  const hit = _cacheGet(path)
  if (hit !== null) return hit
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await caches.open('basecamp-v3')
      const matched = await cache.match(`${BASE}${path}`)
      if (matched) {
        return await matched.json()
      }
    } catch (_) {}
  }
  return null
}

function updateInMemoryCache(prefix, modifyFn) {
  for (const [key, entry] of _cache.entries()) {
    if (key.startsWith(prefix)) {
      const modifiedData = modifyFn(entry.data)
      _cacheSet(key, modifiedData)
    }
  }
}

async function updateSWRoutingCache(prefix, modifyFn) {
  if (typeof window === 'undefined' || !('caches' in window)) return
  try {
    const cache = await caches.open('basecamp-v3')
    const requests = await cache.keys()
    for (const req of requests) {
      const url = new URL(req.url)
      if (url.pathname.startsWith('/api' + prefix)) {
        const cachedResponse = await cache.match(req)
        if (cachedResponse) {
          try {
            const data = await cachedResponse.json()
            const modifiedData = modifyFn(data)
            await cache.put(req, new Response(JSON.stringify(modifiedData), {
              headers: { 'Content-Type': 'application/json' }
            }))
          } catch (_) {}
        }
      }
    }
  } catch (_) {}
}

function applyOptimistic(path, method, fields, tempId, invalidatePrefixes) {
  const prefixes = invalidatePrefixes || []
  if (prefixes.length === 0) {
    const resource = '/' + path.split('/')[1]
    prefixes.push(resource)
  }
  
  for (const prefix of prefixes) {
    const modifyFn = (data) => {
      // Habit logs structure check
      if (prefix === '/habits' && data && typeof data === 'object' && !Array.isArray(data)) {
        const copy = { ...data }
        copy.habits = copy.habits ? [...copy.habits] : []
        copy.logs = copy.logs ? { ...copy.logs } : {}
        
        if (method === 'POST') {
          if (path.endsWith('/log')) {
            const parts = path.split('/')
            const habitId = parts[parts.length - 2]
            const dateStr = fields.date || new Date().toISOString().split('T')[0]
            if (!copy.logs[habitId]) copy.logs[habitId] = []
            if (!copy.logs[habitId].includes(dateStr)) {
              copy.logs[habitId] = [...copy.logs[habitId], dateStr]
            }
          } else {
            const newHabit = { id: tempId, ...fields }
            copy.habits.push(newHabit)
          }
        } else if (method === 'DELETE') {
          const parts = path.split('/')
          const habitId = parts[parts.length - 1]
          copy.habits = copy.habits.filter(h => String(h.id) !== String(habitId))
          delete copy.logs[habitId]
        }
        return copy
      }

      if (!Array.isArray(data)) return data
      
      if (method === 'POST') {
        if (path.endsWith('/progress')) {
          const parts = path.split('/')
          const mediaId = parts[parts.length - 2]
          return data.map(item => String(item.id) === String(mediaId) ? { ...item, current_progress: (item.current_progress || 0) + 1 } : item)
        }
        
        const newItem = { id: tempId, created_at: new Date().toISOString(), ...fields }
        if (prefix === '/todos') {
          newItem.done = false
          newItem.column_id = fields.column_id || 'todo'
        }
        return [newItem, ...data]
      }
      
      if (method === 'PATCH' || method === 'PUT') {
        const parts = path.split('/')
        const itemId = parts[parts.length - 1]
        return data.map(item => String(item.id) === String(itemId) ? { ...item, ...fields } : item)
      }
      
      if (method === 'DELETE') {
        const parts = path.split('/')
        const itemId = parts[parts.length - 1]
        return data.filter(item => String(item.id) !== String(itemId))
      }
      
      return data
    }
    
    updateInMemoryCache(prefix, modifyFn)
    updateSWRoutingCache(prefix, modifyFn)
  }
}

let isSyncing = false

export async function syncQueue() {
  if (isSyncing) return
  const queue = getOfflineQueue()
  if (queue.length === 0) return
  
  isSyncing = true
  console.log('[Offline Sync] Syncing queue of size:', queue.length)
  
  const idMap = {}
  let hasFailed = false
  const remainingQueue = []
  
  for (let i = 0; i < queue.length; i++) {
    const item = queue[i]
    if (hasFailed) {
      remainingQueue.push(item)
      continue
    }
    
    try {
      let resolvedPath = item.path
      for (const [temp, real] of Object.entries(idMap)) {
        resolvedPath = resolvedPath.replace(temp, real)
      }
      
      let resolvedBody = item.body
      if (resolvedBody) {
        for (const [temp, real] of Object.entries(idMap)) {
          resolvedBody = resolvedBody.replace(new RegExp(temp, 'g'), real)
        }
      }
      
      const token = getToken()
      const res = await fetch(`${BASE}${resolvedPath}`, {
        method: item.method,
        body: resolvedBody,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        }
      })
      
      if (!res.ok) {
        const errorText = await res.text()
        console.error('[Offline Sync] Failed to sync item:', item, 'Status:', res.status, 'Response:', errorText)
        if (res.status >= 502 && res.status <= 504) {
          hasFailed = true
          remainingQueue.push(item)
        }
        continue
      }
      
      if (item.method === 'POST') {
        const resJson = await res.json().catch(() => null)
        if (resJson && resJson.id) {
          idMap[item.tempId] = resJson.id
        }
      }
      
      if (item.invalidatePrefixes) {
        invalidateCache(...item.invalidatePrefixes)
      }
    } catch (err) {
      console.error('[Offline Sync] Network error syncing item:', item, err)
      hasFailed = true
      remainingQueue.push(item)
    }
  }
  
  if (remainingQueue.length === 0) {
    localStorage.removeItem('basecamp_offline_queue')
    console.log('[Offline Sync] Queue synced completely successfully!')
    window.dispatchEvent(new CustomEvent('basecamp-sync-completed'))
  } else {
    localStorage.setItem('basecamp_offline_queue', JSON.stringify(remainingQueue))
    console.log('[Offline Sync] Sync suspended, remaining items:', remainingQueue.length)
  }
  
  isSyncing = false
}

// Auto-trigger sync
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.log('[Offline Sync] Network online, triggering sync...')
    syncQueue()
  })
  window.addEventListener('load', () => {
    syncQueue()
  })
}

async function request(path, options = {}) {
  const token = getToken()
  const method = options.method || 'GET'
  
  try {
    const res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    })
    // Only signal "back online" when we actually had queued offline work
    if (getOfflineQueue().length > 0) {
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('basecamp-online'))
      setTimeout(syncQueue, 100)
    }
    
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Unknown error' }))
      throw new Error(err.detail || 'Request failed')
    }
    if (res.status === 204) return null
    return res.json()
  } catch (err) {
    if (isOfflineError(err)) {
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('basecamp-offline'))
    }
    if (method === 'GET') {
      const cached = await getCachedData(path)
      if (cached !== null) return cached
      throw err
    }
    
    if (isOfflineError(err)) {
      console.log(`[Offline UI] Queuing mutation for ${path}`)
      const tempId = 'temp_' + Date.now() + Math.floor(Math.random() * 1000)
      let fields = {}
      try {
        fields = options.body ? JSON.parse(options.body) : {}
      } catch (_) {}
      
      const resource = '/' + path.split('/')[1]
      const prefixes = [resource]
      
      enqueue({
        queueId: 'opt_' + Math.random().toString(36).slice(2),
        path,
        method,
        body: options.body,
        invalidatePrefixes: prefixes,
        tempId,
        isRaw: false
      })
      
      applyOptimistic(path, method, fields, tempId, prefixes)
      
      return { id: tempId, ...fields }
    }
    
    throw err
  }
}

// GET with cache
async function cachedGet(path) {
  const hit = _cacheGet(path)
  if (hit !== null) return hit
  const data = await request(path)
  _cacheSet(path, data)
  return data
}

// Mutation — always live, invalidates cache prefixes after completion
async function mutate(path, options, ...invalidatePrefixes) {
  const data = await request(path, options)
  invalidateCache(...invalidatePrefixes)
  return data
}

async function fetchBlob(path) {
  const token = getToken()
  const res = await fetch(`${BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Download failed')
  }
  return res.blob()
}

async function rawRequest(path, options = {}) {
  const token = getToken()
  const method = options.method || 'GET'
  
  try {
    const res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    })
    
    if (getOfflineQueue().length > 0) {
      setTimeout(syncQueue, 100)
    }
    
    return res
  } catch (err) {
    if (isOfflineError(err)) {
      if (method === 'GET') {
        const cachedData = await getCachedData(path)
        if (cachedData !== null) {
          return new Response(JSON.stringify(cachedData), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          })
        }
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      }
      
      const tempId = 'temp_' + Date.now() + Math.floor(Math.random() * 1000)
      let fields = {}
      try {
        fields = options.body ? JSON.parse(options.body) : {}
      } catch (_) {}
      
      const resource = '/' + path.split('/')[1]
      const prefixes = [resource]
      
      enqueue({
        queueId: 'opt_' + Math.random().toString(36).slice(2),
        path,
        method,
        body: options.body,
        invalidatePrefixes: prefixes,
        tempId,
        isRaw: true
      })
      
      applyOptimistic(path, method, fields, tempId, prefixes)
      
      return new Response(JSON.stringify({ id: tempId, ...fields }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    }
    
    throw err
  }
}

// ─── API surface ────────────────────────────────────────────────────────────
export const api = {
  // Auth — never cached
  login:    (data) => request('/auth/login',    { method: 'POST', body: JSON.stringify(data) }),
  register: (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  me:             ()     => request('/auth/me'),
  updateProfile:  (data) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(data) }),

  // Stats
  stats: () => cachedGet('/stats'),

  // Todos
  getTodos:    ()         => cachedGet('/todos'),
  createTodo:  (data)     => mutate('/todos',       { method: 'POST',  body: JSON.stringify(data) }, '/todos', '/stats'),
  updateTodo:  (id, data) => mutate(`/todos/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, '/todos', '/stats'),
  deleteTodo:  (id)       => mutate(`/todos/${id}`, { method: 'DELETE' }, '/todos', '/stats'),

  // Notes
  getNotes:    ()         => cachedGet('/notes'),
  createNote:  (data)     => mutate('/notes',       { method: 'POST',  body: JSON.stringify(data) }, '/notes'),
  updateNote:  (id, data) => mutate(`/notes/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, '/notes'),
  deleteNote:  (id)       => mutate(`/notes/${id}`, { method: 'DELETE' }, '/notes'),
  getFolders:  ()         => cachedGet('/notes/folders'),
  autoOrganizeNotes:()    => mutate('/notes/auto-organize', { method: 'POST' }, '/notes'),

  // LeetCode
  getLeetcode:    ()         => cachedGet('/leetcode'),
  createLeetcode: (data)     => mutate('/leetcode',        { method: 'POST',  body: JSON.stringify(data) }, '/leetcode', '/stats'),
  updateLeetcode: (id, d)    => mutate(`/leetcode/${id}`,  { method: 'PATCH', body: JSON.stringify(d) }, '/leetcode', '/stats'),
  deleteLeetcode: (id)       => mutate(`/leetcode/${id}`,  { method: 'DELETE' }, '/leetcode', '/stats'),
  autoOrganizeLeetcode:()    => mutate('/leetcode/auto-organize', { method: 'POST' }, '/leetcode', '/stats'),
  fetchLCMeta:    (url)      => request(`/leetcode/fetch-meta?url=${encodeURIComponent(url)}`),
  getDailyLeetcode: ()       => request('/leetcode/daily'),
  completeDailyLeetcode: (problem_id) => mutate('/leetcode/daily/complete', { method: 'POST', body: JSON.stringify({ problem_id }) }, '/leetcode', '/stats'),

  // Coding Patterns
  getCodingPatterns:   ()         => cachedGet('/coding-patterns'),
  createCodingPattern: (data)     => mutate('/coding-patterns',       { method: 'POST',  body: JSON.stringify(data) }, '/coding-patterns'),
  updateCodingPattern: (id, data) => mutate(`/coding-patterns/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, '/coding-patterns'),
  deleteCodingPattern: (id)       => mutate(`/coding-patterns/${id}`, { method: 'DELETE' }, '/coding-patterns'),
  getPatternFolders:   ()         => cachedGet('/pattern-folders'),
  createPatternFolder: (data)    => mutate('/pattern-folders',       { method: 'POST',  body: JSON.stringify(data) }, '/pattern-folders'),
  updatePatternFolder: (id, data) => mutate(`/pattern-folders/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, '/pattern-folders', '/coding-patterns'),
  deletePatternFolder: (id)       => mutate(`/pattern-folders/${id}`, { method: 'DELETE' }, '/pattern-folders', '/coding-patterns'),

  // Bookmarks
  getBookmarks:   ()     => cachedGet('/bookmarks'),
  createBookmark: (data) => mutate('/bookmarks',       { method: 'POST',  body: JSON.stringify(data) }, '/bookmarks'),
  deleteBookmark: (id)   => mutate(`/bookmarks/${id}`, { method: 'DELETE' }, '/bookmarks'),


  downloadBookmarkPage: (id) => {
    const token = getToken()
    return fetch(`${BASE}/bookmarks/${id}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).then(async (r) => {
      if (!r.ok) {
        const err = await r.json().catch(() => ({}))
        return Promise.reject(err.detail || 'Download failed')
      }
      const disposition = r.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="?([^"]+)"?/)
      const blob = await r.blob()
      return { blob, filename: match?.[1] || 'page.html' }
    })
  },

  // Job applications
  getJobs:    ()         => cachedGet('/jobs'),
  createJob:  (data)     => mutate('/jobs',       { method: 'POST',  body: JSON.stringify(data) }, '/jobs'),
  updateJob:  (id, data) => mutate(`/jobs/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, '/jobs'),
  deleteJob:  (id)       => mutate(`/jobs/${id}`, { method: 'DELETE' }, '/jobs'),

  // Resume
  getResumes:     ()           => cachedGet('/resumes'),
  updateResume:   (id, data)   => mutate(`/resumes/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, '/resumes'),
  deleteResume:   (id)         => mutate(`/resumes/${id}`, { method: 'DELETE' }, '/resumes'),
  fetchResumeBlob: (id)        => fetchBlob(`/resumes/${id}/download`),
  uploadResume: (file) => {
    const token = getToken()
    const form = new FormData()
    form.append('file', file)
    return fetch(`${BASE}/resumes`, {
      method: 'POST',
      body: form,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).then(async r => {
      if (!r.ok) {
        const err = await r.json().catch(() => ({}))
        return Promise.reject(new Error(err.detail || 'Upload failed'))
      }
      const data = await r.json()
      invalidateCache('/resumes')
      return data
    })
  },

  // Habits
  getHabits:   ()           => cachedGet('/habits'),
  addHabit:    (data)       => mutate('/habits',           { method: 'POST',   body: JSON.stringify(data) }, '/habits'),
  logHabit:    (id, data)   => mutate(`/habits/${id}/log`, { method: 'POST',   body: JSON.stringify(data) }, '/habits'),
  deleteHabit: (id)         => mutate(`/habits/${id}`,     { method: 'DELETE' }, '/habits'),

  // Journal
  getJournal:    ()         => cachedGet('/journal'),
  addJournal:    (data)     => mutate('/journal',       { method: 'POST', body: JSON.stringify(data) }, '/journal'),
  updateJournal: (id, data) => mutate(`/journal/${id}`, { method: 'PUT',  body: JSON.stringify(data) }, '/journal'),

  // Flashcards
  getFlashcards:   ()         => cachedGet('/flashcards'),
  addFlashcard:    (data)     => mutate('/flashcards',       { method: 'POST',   body: JSON.stringify(data) }, '/flashcards'),
  rateFlashcard:   (id, data) => mutate(`/flashcards/${id}`, { method: 'PUT',    body: JSON.stringify(data) }, '/flashcards'),
  deleteFlashcard: (id)       => mutate(`/flashcards/${id}`, { method: 'DELETE' }, '/flashcards'),

  // DSA Topic Selector
  getDSATopics:      ()                    => cachedGet('/dsa-topics'),
  getRandomDSATopic: ()                    => request('/dsa-topics/random'),
  getDSAImportHelp:  ()                    => request('/dsa-topics/import-help'),
  importDSATopics:   (text, replace=false) => mutate('/dsa-topics/import', { method: 'POST', body: JSON.stringify({ text, replace }) }, '/dsa-topics'),
  clearDSATopics:    ()                    => mutate('/dsa-topics/all', { method: 'DELETE' }, '/dsa-topics'),
  addDSATopic:       (data)                => mutate('/dsa-topics/custom', { method: 'POST', body: JSON.stringify(data) }, '/dsa-topics'),
  deleteDSATopic:    (id)                  => mutate(`/dsa-topics/custom/${id}`, { method: 'DELETE' }, '/dsa-topics'),
  updateDSATopic:    (key, action)         => mutate(`/dsa-topics/${key}`, { method: 'PUT', body: JSON.stringify({ action }) }, '/dsa-topics'),

  // Prep Checklist
  getPrep:    ()         => cachedGet('/prep'),
  getPrepOverview: ()    => cachedGet('/prep/overview'),
  addPrep:    (data)     => mutate('/prep',       { method: 'POST',   body: JSON.stringify(data) }, '/prep', '/prep/overview'),
  updatePrep: (id, data) => mutate(`/prep/${id}`, { method: 'PUT',    body: JSON.stringify(data) }, '/prep', '/prep/overview'),
  deletePrep: (id)       => mutate(`/prep/${id}`, { method: 'DELETE' }, '/prep', '/prep/overview'),

  // Goals
  getGoals:    ()         => cachedGet('/goals'),
  addGoal:     (data)     => mutate('/goals',           { method: 'POST', body: JSON.stringify(data) }, '/goals', '/prep/overview'),
  updateGoal:  (id, data) => mutate(`/goals/${id}`,     { method: 'PUT',  body: JSON.stringify(data) }, '/goals', '/prep/overview'),
  deleteGoal:  (id)       => mutate(`/goals/${id}`,     { method: 'DELETE' }, '/goals', '/prep/overview'),

  // Full-text Search
  search: (q) => cachedGet(`/search?q=${encodeURIComponent(q)}`),
  reindex: () => request('/search/reindex', { method: 'POST' }),
  getDailyRecap: () => request('/home/daily-recap'),

  // Document Vault
  getDocuments:    ()        => cachedGet('/documents'),
  getVaultStatus:  ()        => request('/documents/vault-status'),
  setVaultPin:     (data)    => request('/documents/set-vault-pin',    { method: 'POST', body: JSON.stringify(data) }),
  verifyVaultPin:  (data)    => request('/documents/verify-vault-pin', { method: 'POST', body: JSON.stringify(data) }),
  autoOrganizeDocuments: ()  => request('/documents/auto-organize', { method: 'POST' }),
  uploadDocument:  (form)    => {
    const token = getToken()
    return fetch(`${BASE}/documents/upload`, {
      method: 'POST', body: form,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).then(r => r.ok ? r.json() : r.json().then(e => Promise.reject(e)))
      .then(d => { invalidateCache('/documents'); return d })
  },
  downloadDocument: (id) => {
    const token = getToken()
    return fetch(`${BASE}/documents/${id}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).then(r => r.ok ? r.blob() : Promise.reject('Download failed'))
  },
  deleteDocument: (id) => mutate(`/documents/${id}`, { method: 'DELETE' }, '/documents'),
  analyzeDocument: (id) => request(`/documents/${id}/analyze`, { method: 'POST' }),
  getDocumentText: (id) => request(`/documents/${id}/text`),

  // Drawings
  getDrawings:         ()         => cachedGet('/drawings'),
  createDrawing:       (data)     => mutate('/drawings',       { method: 'POST', body: JSON.stringify(data) }, '/drawings'),
  getDrawing:          (id)       => request(`/drawings/${id}`),
  updateDrawing:       (id, data) => mutate(`/drawings/${id}`, { method: 'PUT',  body: JSON.stringify(data) }, '/drawings'),
  deleteDrawing:       (id)       => mutate(`/drawings/${id}`, { method: 'DELETE' }, '/drawings'),
  autoOrganizeDrawings:()         => mutate('/drawings/auto-organize', { method: 'POST' }, '/drawings'),

  // Timetable / Day Scheduler
  getTimetable:         ()         => cachedGet('/timetable'),
  addTimetableBlock:    (data)     => mutate('/timetable',       { method: 'POST', body: JSON.stringify(data) }, '/timetable'),
  updateTimetableBlock: (id, data) => mutate(`/timetable/${id}`, { method: 'PUT',  body: JSON.stringify(data) }, '/timetable'),
  deleteTimetableBlock: (id)       => mutate(`/timetable/${id}`, { method: 'DELETE' }, '/timetable'),
  bulkAddTimetable:     (events)   => mutate('/timetable/bulk',   { method: 'POST', body: JSON.stringify({ events }) }, '/timetable'),

  // Backup
  triggerBackup: () => request('/backup/trigger', { method: 'POST' }),
  listBackups:   () => request('/backup/list'),

  // Expenses
  getExpenses:        (month)    => cachedGet(month ? `/expenses?month=${month}` : '/expenses'),
  getExpenseSummary:  ()         => cachedGet('/expenses/summary'),
  createExpense:      (data)     => mutate('/expenses',         { method: 'POST',   body: JSON.stringify(data) }, '/expenses'),
  updateExpense:      (id, data) => mutate(`/expenses/${id}`,   { method: 'PUT',    body: JSON.stringify(data) }, '/expenses'),
  deleteExpense:      (id)       => mutate(`/expenses/${id}`,   { method: 'DELETE' }, '/expenses'),

  // Media Tracker
  getMedia:           (params)   => cachedGet(`/media${params ? '?' + new URLSearchParams(params) : ''}`),
  createMedia:        (data)     => mutate('/media',            { method: 'POST',   body: JSON.stringify(data) }, '/media'),
  updateMedia:        (id, data) => mutate(`/media/${id}`,      { method: 'PUT',    body: JSON.stringify(data) }, '/media'),
  deleteMedia:        (id)       => mutate(`/media/${id}`,      { method: 'DELETE' }, '/media'),
  incrementMedia:     (id)       => mutate(`/media/${id}/progress`, { method: 'POST' }, '/media'),

  // Sleep & Energy
  getSleep:           (days)     => cachedGet(days ? `/sleep?days=${days}` : '/sleep'),
  getSleepStats:      ()         => cachedGet('/sleep/stats'),
  logSleep:           (data)     => mutate('/sleep',            { method: 'POST',   body: JSON.stringify(data) }, '/sleep'),
  updateSleep:        (id, data) => mutate(`/sleep/${id}`,      { method: 'PUT',    body: JSON.stringify(data) }, '/sleep'),
  deleteSleep:        (id)       => mutate(`/sleep/${id}`,      { method: 'DELETE' }, '/sleep'),

  // NL Quick Entry
  quickEntry: (text) => request('/ai/quick-entry', { method: 'POST', body: JSON.stringify({ text }) }),
  undoAction: ({ method, path }) => mutate(path.replace(/^\/api/, ''), { method }, '/todos', '/habits', '/notes', '/timetable', '/revision'),

  // Revision Queue + spaced repetition
  getRevisionQueue:       ()     => request('/revision'),
  addRevisionItem:        (data) => mutate('/revision', { method: 'POST', body: JSON.stringify(data) }, '/revision'),
  deleteRevisionItem:     (id)   => mutate(`/revision/${id}`, { method: 'DELETE' }, '/revision'),
  getRevisionSuggestions: ()     => request('/revision/suggestions'),

  // AI LeetCode Coach
  reviewLeetcode: (problem_id, code) => request('/leetcode/review', { method: 'POST', body: JSON.stringify({ problem_id, code }) }),
  dryRunLeetcode: (data) => request('/leetcode/dry-run', { method: 'POST', body: JSON.stringify(data) }),

  // Mock Interviewer
  getInterviewQuestion: ()     => request('/interview/question'),
  evaluateInterview:    (data) => request('/interview/evaluate', { method: 'POST', body: JSON.stringify(data) }),
  getInterviewSessions: ()     => request('/interview/sessions'),

  // Code Editor (raw — return Response so caller can handle status)
  get:    (path)       => rawRequest(path, { method: 'GET' }),
  post:   (path, data) => rawRequest(path, { method: 'POST',   body: JSON.stringify(data) }),
  put:    (path, data) => rawRequest(path, { method: 'PUT',    body: JSON.stringify(data) }),
  delete: (path)       => rawRequest(path, { method: 'DELETE' }),

  // Resume / JD Match Scorer
  analyzeMatch: (data) => request('/match-scorer/analyze', { method: 'POST', body: JSON.stringify(data) }),
  saveMatchAnalysis: (data) => mutate('/match-scorer/save', { method: 'POST', body: JSON.stringify(data) }, '/match-scorer'),
  getMatchHistory: () => cachedGet('/match-scorer/history'),
  deleteMatchHistory: (id) => mutate(`/match-scorer/history/${id}`, { method: 'DELETE' }, '/match-scorer'),

  // Cook Tracker
  getHouseholdMembers: (id) => request(`/household/${id}/members`),
  createHousehold: (data) => request('/household/create', { method: 'POST', body: JSON.stringify(data) }),
  joinHousehold: (data) => request('/household/join', { method: 'POST', body: JSON.stringify(data) }),
  getCookProfile: (id) => request(`/cook/profile/${id}`),
  updateCookProfile: (id, data, member) => mutate(`/cook/profile/${id}${member ? '?member_name=' + encodeURIComponent(member) : ''}`, { method: 'POST', body: JSON.stringify(data) }, '/cook'),
  getPayments: (id) => request(`/cook/payments/${id}`),
  addPayment: (id, data) => mutate(`/cook/payments/${id}`, { method: 'POST', body: JSON.stringify(data) }, '/cook'),
  deletePayment: (id, houseId, member) => mutate(`/cook/payments/${id}?household_id=${houseId}&member_name=${encodeURIComponent(member)}`, { method: 'DELETE' }, '/cook'),
  getLoans: (id) => request(`/cook/loans/${id}`),
  addLoan: (id, data) => mutate(`/cook/loans/${id}`, { method: 'POST', body: JSON.stringify(data) }, '/cook'),
  deleteLoan: (id, houseId, member) => mutate(`/cook/loans/${id}?household_id=${houseId}&member_name=${encodeURIComponent(member)}`, { method: 'DELETE' }, '/cook'),
  getAttendance: (id) => request(`/cook/attendance/${id}`),
  addAttendance: (id, data) => mutate(`/cook/attendance/${id}`, { method: 'POST', body: JSON.stringify(data) }, '/cook'),
  getInventory: (id) => request(`/cook/inventory/${id}`),
  addInventory: (id, data) => mutate(`/cook/inventory/${id}`, { method: 'POST', body: JSON.stringify(data) }, '/cook'),
  deleteInventory: (id, houseId, member) => mutate(`/cook/inventory/${id}?household_id=${houseId}&member_name=${encodeURIComponent(member)}`, { method: 'DELETE' }, '/cook'),
  logUsage: (itemId, data, houseId) => mutate(`/cook/inventory/log-usage/${itemId}?household_id=${houseId}`, { method: 'POST', body: JSON.stringify(data) }, '/cook'),
  getInventoryLastClosing: (houseId, itemId) => request(`/cook/inventory/${houseId}/last-closing/${itemId}`),
  addUsageLog: (houseId, data) => mutate(`/cook/usage-log/${houseId}`, { method: 'POST', body: JSON.stringify(data) }, '/cook'),
  getShoppingList: (houseId) => request(`/cook/shopping-list/${houseId}`),
  addShoppingItem: (houseId, data) => mutate(`/cook/shopping-list/${houseId}`, { method: 'POST', body: JSON.stringify(data) }, '/cook'),
  toggleShoppingItemBought: (id, bought, houseId) => mutate(`/cook/shopping-list/${id}/bought?household_id=${houseId}`, { method: 'PATCH', body: JSON.stringify({ is_bought: bought }) }, '/cook'),
  deleteShoppingItem: (id, houseId) => mutate(`/cook/shopping-list/${id}?household_id=${houseId}`, { method: 'DELETE' }, '/cook'),
  getWeightLog: (id) => request(`/cook/weight-log/${id}`),
  addWeightLog: (id, data) => mutate(`/cook/weight-log/${id}`, { method: 'POST', body: JSON.stringify(data) }, '/cook'),
  deleteWeightLog: (id, houseId, member) => mutate(`/cook/weight-log/${id}?household_id=${houseId}&member_name=${encodeURIComponent(member)}`, { method: 'DELETE' }, '/cook'),
}
