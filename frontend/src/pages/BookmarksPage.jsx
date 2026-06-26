import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { consumeSearchJump } from '../hooks/useSearchJump'
import { useToast } from '../components/Toast'
import {
  Plus, Trash2, ExternalLink, X, Bookmark, Download, Loader2, Search, Globe,
} from 'lucide-react'

const CATEGORIES = ['DSA', 'System Design', 'Interview Prep', 'Docs', 'Tools', 'General']

const CATEGORY_COLORS = {
  DSA: '#0ea5e9',
  'System Design': '#8b5cf6',
  'Interview Prep': '#f59e0b',
  Docs: '#10b981',
  Tools: '#ec4899',
  General: '#64748b',
}

function getFavicon(url) {
  try {
    const domain = new URL(url.startsWith('http') ? url : `https://${url}`).hostname
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`
  } catch {
    return null
  }
}

function getHostname(url) {
  try {
    return new URL(url.startsWith('http') ? url : `https://${url}`).hostname
  } catch {
    return url
  }
}

function Favicon({ url }) {
  const [failed, setFailed] = useState(false)
  const src = getFavicon(url)
  if (failed || !src) {
    return <Globe size={16} className="text-foreground-muted" />
  }
  return (
    <img
      src={src}
      alt=""
      className="w-5 h-5"
      onError={() => setFailed(true)}
    />
  )
}

export default function BookmarksPage() {
  const toast = useToast()
  const [bookmarks, setBookmarks] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ title: '', url: '', category: 'General' })
  const [filterCat, setFilterCat] = useState('All')
  const [search, setSearch] = useState('')
  const [downloadingId, setDownloadingId] = useState(null)

  useEffect(() => {
    api.getBookmarks()
      .then(data => {
        setBookmarks(data)
        const jump = consumeSearchJump('bookmark')
        if (jump) setSearch(jump.title)
      })
      .finally(() => setLoading(false))
  }, [])

  const categories = ['All', ...new Set([...CATEGORIES, ...bookmarks.map(b => b.category)])]

  const filtered = bookmarks.filter(b => {
    const matchesCat = filterCat === 'All' || b.category === filterCat
    const q = search.trim().toLowerCase()
    const matchesSearch = !q
      || b.title.toLowerCase().includes(q)
      || b.url.toLowerCase().includes(q)
      || b.category.toLowerCase().includes(q)
    return matchesCat && matchesSearch
  })

  const grouped = filtered.reduce((acc, b) => {
    if (!acc[b.category]) acc[b.category] = []
    acc[b.category].push(b)
    return acc
  }, {})

  const createBm = async () => {
    if (!form.title.trim() || !form.url.trim()) return
    let url = form.url.trim()
    if (!url.startsWith('http')) url = `https://${url}`
    try {
      const b = await api.createBookmark({ ...form, url })
      setBookmarks(prev => [...prev, b])
      setForm({ title: '', url: '', category: 'General' })
      setShowForm(false)
      toast.success('Bookmark saved')
    } catch (err) {
      toast.error(err.message || 'Could not save bookmark')
    }
  }

  const deleteBm = async (id) => {
    if (!confirm('Delete this bookmark?')) return
    await api.deleteBookmark(id)
    setBookmarks(prev => prev.filter(x => x.id !== id))
    toast.success('Bookmark removed')
  }

  const downloadPage = async (bookmark) => {
    setDownloadingId(bookmark.id)
    try {
      const { blob, filename } = await api.downloadBookmarkPage(bookmark.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
      toast.success(`Downloaded "${bookmark.title}"`)
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Could not download page')
    } finally {
      setDownloadingId(null)
    }
  }

  const exportAll = () => {
    if (bookmarks.length === 0) return
    const payload = {
      exported_at: new Date().toISOString(),
      count: bookmarks.length,
      bookmarks: bookmarks.map(({ id, title, url, category, created_at }) => ({
        id, title, url, category, created_at,
      })),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bookmarks-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Bookmarks exported')
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar */}
      <div className="apple-glass-elevated rounded-[22px] px-4 sm:px-5 py-4 flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted pointer-events-none" />
          <input
            className="apple-glass-input w-full rounded-xl pl-10 pr-4 py-2.5 text-sm"
            placeholder="Search bookmarks…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {bookmarks.length > 0 && (
            <button
              type="button"
              onClick={exportAll}
              className="apple-glass-btn flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border-none"
            >
              <Download size={14} />
              Export
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowForm(v => !v)}
            className="apple-glass-btn-primary flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border-none"
          >
            <Plus size={15} />
            Add Link
          </button>
        </div>
      </div>

      {/* Category pills */}
      <div className="flex gap-2 flex-wrap">
        {categories.map(c => (
          <button
            key={c}
            type="button"
            onClick={() => setFilterCat(c)}
            className={`apple-glass-pill text-xs px-3.5 py-1.5 rounded-full font-semibold border-none cursor-pointer transition-all ${
              filterCat === c ? 'active' : 'text-foreground-muted hover:text-foreground'
            }`}
          >
            {c}
            {c !== 'All' && (
              <span className="ml-1.5 opacity-60 font-mono text-[10px]">
                {bookmarks.filter(b => b.category === c).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Add form */}
      {showForm && (
        <div className="apple-glass-elevated rounded-[22px] p-5 max-w-lg scale-in">
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm font-bold font-heading text-foreground">New Bookmark</p>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="apple-glass-btn p-2 rounded-lg border-none"
            >
              <X size={15} />
            </button>
          </div>
          <div className="flex flex-col gap-3">
            <input
              className="apple-glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              placeholder="Title"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            />
            <input
              className="apple-glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
              placeholder="https://…"
              value={form.url}
              onChange={e => setForm(f => ({ ...f, url: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && createBm()}
            />
            <select
              className="apple-glass-input w-full rounded-xl px-3.5 py-2.5 text-sm cursor-pointer"
              value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
            >
              {CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="apple-glass-btn px-4 py-2 rounded-xl text-xs font-semibold border-none">
                Cancel
              </button>
              <button type="button" onClick={createBm} className="apple-glass-btn-primary px-4 py-2 rounded-xl text-xs font-semibold border-none">
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="apple-glass-card flex items-center justify-center gap-3 py-20 text-sm text-foreground-muted">
          <Loader2 size={20} className="animate-spin text-accent" />
          Loading bookmarks…
        </div>
      ) : bookmarks.length === 0 ? (
        <div className="apple-glass-card flex flex-col items-center justify-center gap-4 py-20 text-center px-6">
          <div className="w-14 h-14 rounded-2xl apple-glass-elevated flex items-center justify-center text-accent">
            <Bookmark size={26} />
          </div>
          <div>
            <p className="text-base font-bold text-foreground">No bookmarks yet</p>
            <p className="text-sm text-foreground-muted mt-1 max-w-xs">
              Save LeetCode sheets, docs, and prep links in one frosted library.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="apple-glass-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold border-none"
          >
            Add your first link
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="apple-glass-card py-16 text-center text-sm text-foreground-muted">
          No bookmarks match your search.
        </div>
      ) : (
        <div className="flex flex-col gap-7">
          {Object.entries(grouped).map(([cat, bms]) => (
            <section key={cat}>
              <div className="flex items-center gap-2.5 mb-3.5 px-1">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: CATEGORY_COLORS[cat] || 'var(--text-muted)' }}
                />
                <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground-secondary">
                  {cat}
                </h3>
                <span className="apple-glass-pill text-[10px] font-mono px-2 py-0.5 rounded-full text-foreground-muted">
                  {bms.length}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {bms.map(b => (
                  <article key={b.id} className="apple-glass-card group p-4 flex flex-col min-h-[140px]">
                    <div className="flex items-start gap-3 flex-1">
                      <div className="w-9 h-9 rounded-xl apple-glass-elevated flex items-center justify-center shrink-0 overflow-hidden">
                        <Favicon url={b.url} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground truncate" title={b.title}>
                          {b.title}
                        </p>
                        <p className="text-[11px] text-foreground-muted truncate mt-0.5 font-mono">
                          {getHostname(b.url)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-[var(--apple-glass-border-subtle)]">
                      <span
                        className="text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full"
                        style={{
                          color: CATEGORY_COLORS[cat] || 'var(--text-muted)',
                          background: `color-mix(in srgb, ${CATEGORY_COLORS[cat] || '#64748b'} 14%, transparent)`,
                          border: `1px solid color-mix(in srgb, ${CATEGORY_COLORS[cat] || '#64748b'} 28%, transparent)`,
                        }}
                      >
                        {cat}
                      </span>
                      <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => downloadPage(b)}
                          disabled={downloadingId === b.id}
                          title="Download snapshot"
                          className="apple-glass-btn p-1.5 rounded-lg border-none"
                        >
                          {downloadingId === b.id
                            ? <Loader2 size={13} className="animate-spin" />
                            : <Download size={13} />}
                        </button>
                        <a
                          href={b.url.startsWith('http') ? b.url : `https://${b.url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open"
                          className="apple-glass-btn p-1.5 rounded-lg inline-flex border-none"
                        >
                          <ExternalLink size={13} />
                        </a>
                        <button
                          type="button"
                          onClick={() => deleteBm(b.id)}
                          title="Delete"
                          className="apple-glass-btn p-1.5 rounded-lg border-none hover:!text-[var(--accent-danger)]"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}