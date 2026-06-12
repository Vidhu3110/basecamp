import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { Plus, Trash2, ExternalLink, X, Bookmark } from 'lucide-react'
import { Card, Button, Input, EmptyState, PageTransition } from '../components/shared'

const CATEGORY_COLORS = {
  'DSA': '#0ea5e9', 'System Design': '#8b5cf6', 'Interview Prep': '#f59e0b',
  'Docs': '#10b981', 'Tools': '#ec4899', 'General': '#64748b'
}

function getFavicon(url) {
  try {
    const domain = new URL(url).hostname
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`
  } catch { return null }
}

export default function BookmarksPage() {
  const [bookmarks, setBms] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ title: '', url: '', category: 'General' })
  const [filterCat, setFilterCat] = useState('All')

  useEffect(() => { api.getBookmarks().then(setBms) }, [])

  const categories = ['All', ...new Set(bookmarks.map(b => b.category))]
  const filtered = filterCat === 'All' ? bookmarks : bookmarks.filter(b => b.category === filterCat)

  const grouped = filtered.reduce((acc, b) => {
    if (!acc[b.category]) acc[b.category] = []
    acc[b.category].push(b)
    return acc
  }, {})

  const createBm = async () => {
    if (!form.title.trim() || !form.url.trim()) return
    let url = form.url
    if (!url.startsWith('http')) url = 'https://' + url
    const b = await api.createBookmark({ ...form, url })
    setBms(prev => [...prev, b])
    setForm({ title: '', url: '', category: 'General' })
    setShowForm(false)
  }

  const deleteBm = async (id) => {
    if (!confirm('Delete this bookmark?')) return
    await api.deleteBookmark(id)
    setBms(prev => prev.filter(x => x.id !== id))
  }

  return (
    <PageTransition>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 pb-24">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)]/40 pb-5">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
              <Bookmark size={26} className="text-[var(--accent)]" /> Bookmarks
            </h1>
            <p className="text-[var(--text-secondary)] text-sm mt-1 font-medium">Save your favorite links, DSA sheets, and documentation reference sheets</p>
          </div>
          <Button onClick={() => setShowForm(true)} variant="primary" className="flex items-center gap-1.5 py-2">
            <Plus size={16} /> Add Link
          </Button>
        </div>

        {/* Category filter */}
        <div className="flex gap-2 flex-wrap mb-1">
          {categories.map(c => (
            <button 
              key={c} 
              onClick={() => setFilterCat(c)}
              className={`text-xs px-3.5 py-1.5 rounded-full transition-all border font-semibold cursor-pointer
                ${filterCat === c 
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-white shadow-sm shadow-[var(--accent)]/25' 
                  : 'border-[var(--border)]/30 bg-[var(--surface)] text-[var(--text-secondary)] hover:bg-[var(--glass-hover)] hover:text-[var(--text)]'}`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Add form */}
        {showForm && (
          <Card hoverable={false} className="max-w-[460px] p-5 flex flex-col gap-3.5 border border-[var(--border)] bg-[var(--surface)] scale-in">
            <div className="flex justify-between items-center pb-2 border-b border-[var(--border)]/30">
              <p className="text-xs font-bold font-heading text-[var(--text)]">New Bookmark</p>
              <Button variant="ghost" className="p-1 text-[var(--text-secondary)] hover:text-[var(--text)] border-none bg-transparent" onClick={() => setShowForm(false)}>
                <X size={15} />
              </Button>
            </div>
            <div className="flex flex-col gap-3">
              <Input placeholder="Title" value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))} className="w-full text-sm" />
              <Input placeholder="URL" value={form.url} onChange={e => setForm(f => ({...f, url: e.target.value}))} onKeyDown={e => e.key === 'Enter' && createBm()} className="w-full text-sm" />
              <select className="input text-sm py-2 px-3 bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-xl outline-none focus:border-[var(--accent)] focus:outline-none" value={form.category} onChange={e => setForm(f => ({...f, category: e.target.value}))}>
                {['DSA','System Design','Interview Prep','Docs','Tools','General'].map(c => <option key={c} className="bg-[var(--bg-2)] text-[var(--text)]">{c}</option>)}
              </select>
              <div className="flex gap-2 justify-end mt-2 pt-2 border-t border-[var(--border)]/30">
                <Button variant="secondary" onClick={() => setShowForm(false)} className="text-xs">Cancel</Button>
                <Button onClick={createBm} variant="primary" className="text-xs">Save</Button>
              </div>
            </div>
          </Card>
        )}

        {/* Grouped bookmarks */}
        <div className="flex flex-col gap-6">
          {Object.entries(grouped).map(([cat, bms]) => (
            <div key={cat} className="flex flex-col gap-3.5">
              <div className="flex items-center gap-2 px-1">
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: CATEGORY_COLORS[cat] || 'var(--text-muted)' }} />
                <h3 className="text-xs font-extrabold uppercase tracking-widest text-[var(--text-secondary)]">{cat}</h3>
                <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)]/10 text-[var(--text-muted)]">{bms.length}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {bms.map(b => (
                  <Card 
                    key={b.id} 
                    className="group relative flex items-center gap-3.5 p-3.5 border border-[var(--border)] bg-[var(--surface)]"
                  >
                    <img src={getFavicon(b.url)} alt="" className="w-6 h-6 rounded-lg bg-black/20 p-0.5 shrink-0 flex-shrink-0"
                         onError={e => e.target.style.display='none'} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[var(--text)] truncate">{b.title}</p>
                      <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5 font-mono">
                        {new URL(b.url.startsWith('http') ? b.url : 'https://' + b.url).hostname}
                      </p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <a href={b.url} target="_blank" rel="noopener noreferrer"
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded hover:bg-[var(--glass-hover)] text-[var(--accent)]">
                        <ExternalLink size={13} />
                      </a>
                      <button onClick={() => deleteBm(b.id)}
                              className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded hover:bg-red-500/10 text-red-400 bg-transparent border-none cursor-pointer">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>

        {bookmarks.length === 0 && (
          <EmptyState 
            icon={Bookmark}
            iconColor="var(--accent)"
            title="No bookmarks yet"
            description="Save your go-to LeetCode, docs, and prep links."
            actionLabel="Add Link"
            onAction={() => setShowForm(true)}
          />
        )}
      </div>
    </PageTransition>
  )
}
