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
function getToken() { return localStorage.getItem('dashboard_token') }

async function request(path, options = {}) {
  const token = getToken()
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Unknown error' }))
    throw new Error(err.detail || 'Request failed')
  }
  if (res.status === 204) return null
  return res.json()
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

async function rawRequest(path, options = {}) {
  const token = getToken()
  return fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })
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

  // LeetCode
  getLeetcode:    ()         => cachedGet('/leetcode'),
  createLeetcode: (data)     => mutate('/leetcode',        { method: 'POST',  body: JSON.stringify(data) }, '/leetcode', '/stats'),
  updateLeetcode: (id, d)    => mutate(`/leetcode/${id}`,  { method: 'PATCH', body: JSON.stringify(d) }, '/leetcode', '/stats'),
  deleteLeetcode: (id)       => mutate(`/leetcode/${id}`,  { method: 'DELETE' }, '/leetcode', '/stats'),
  autoOrganizeLeetcode:()    => mutate('/leetcode/auto-organize', { method: 'POST' }, '/leetcode', '/stats'),
  fetchLCMeta:    (url)      => request(`/leetcode/fetch-meta?url=${encodeURIComponent(url)}`),

  // Bookmarks
  getBookmarks:   ()     => cachedGet('/bookmarks'),
  createBookmark: (data) => mutate('/bookmarks',       { method: 'POST',  body: JSON.stringify(data) }, '/bookmarks'),
  deleteBookmark: (id)   => mutate(`/bookmarks/${id}`, { method: 'DELETE' }, '/bookmarks'),

  // Gmail
  getGmailConfig:  ()       => cachedGet('/gmail/config'),
  saveGmailConfig: (data)   => mutate('/gmail/config',       { method: 'POST', body: JSON.stringify(data) }, '/gmail'),
  getEmails:       ()       => cachedGet('/gmail/emails'),
  syncEmails:      (emails) => mutate('/gmail/emails/sync',  { method: 'POST', body: JSON.stringify(emails) }, '/gmail/emails'),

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

  // Prep Checklist
  getPrep:    ()         => cachedGet('/prep'),
  addPrep:    (data)     => mutate('/prep',       { method: 'POST',   body: JSON.stringify(data) }, '/prep'),
  updatePrep: (id, data) => mutate(`/prep/${id}`, { method: 'PUT',    body: JSON.stringify(data) }, '/prep'),
  deletePrep: (id)       => mutate(`/prep/${id}`, { method: 'DELETE' }, '/prep'),

  // Full-text Search
  search: (q) => cachedGet(`/search?q=${encodeURIComponent(q)}`),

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

  // Backup
  triggerBackup: () => request('/backup/trigger', { method: 'POST' }),
  listBackups:   () => request('/backup/list'),

  // Code Editor (raw — return Response so caller can handle status)
  get:    (path)       => rawRequest(path, { method: 'GET' }),
  post:   (path, data) => rawRequest(path, { method: 'POST',   body: JSON.stringify(data) }),
  put:    (path, data) => rawRequest(path, { method: 'PUT',    body: JSON.stringify(data) }),
  delete: (path)       => rawRequest(path, { method: 'DELETE' }),
}
