import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { Plus, Trash2, ExternalLink, X } from 'lucide-react'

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
    await api.deleteBookmark(id)
    setBms(prev => prev.filter(x => x.id !== id))
  }

  return (
    <div className="fade-in">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold" style={{fontFamily: 'Syne, sans-serif', color: 'var(--text)'}}>Bookmarks</h2>
        <button className="btn btn-primary" onClick={() => setShowForm(true)}>
          <Plus size={15} /> Add Link
        </button>
      </div>

      {/* Category filter */}
      <div className="flex gap-2 flex-wrap mb-5">
        {categories.map(c => (
          <button key={c} onClick={() => setFilterCat(c)}
                  className="text-sm px-3 py-1.5 rounded-full transition-all"
                  style={{
                    background: filterCat === c ? 'var(--accent)' : 'var(--glass)',
                    color: filterCat === c ? '#fff' : 'var(--text-muted)',
                    border: `1px solid ${filterCat === c ? 'var(--accent)' : 'var(--glass-border-subtle)'}`,
                    cursor: 'pointer'
                  }}>{c}</button>
        ))}
      </div>

      {/* Add form */}
      {showForm && (
        <div className="card mb-5" style={{maxWidth: '460px'}}>
          <div className="flex justify-between items-center mb-3">
            <p className="font-semibold" style={{color: 'var(--text)'}}>New Bookmark</p>
            <button onClick={() => setShowForm(false)} style={{background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)'}}>
              <X size={15} />
            </button>
          </div>
          <div className="space-y-2">
            <input className="input" placeholder="Title" value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))} />
            <input className="input" placeholder="URL" value={form.url} onChange={e => setForm(f => ({...f, url: e.target.value}))}
                   onKeyDown={e => e.key === 'Enter' && createBm()} />
            <select className="input" value={form.category} onChange={e => setForm(f => ({...f, category: e.target.value}))}>
              {['DSA','System Design','Interview Prep','Docs','Tools','General'].map(c => <option key={c}>{c}</option>)}
            </select>
            <div className="flex gap-2">
              <button className="btn btn-primary" onClick={createBm}>Save</button>
              <button className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Grouped bookmarks */}
      {Object.entries(grouped).map(([cat, bms]) => (
        <div key={cat} className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full" style={{background: CATEGORY_COLORS[cat] || '#64748b'}} />
            <h3 className="text-sm font-semibold" style={{color: 'var(--text)'}}>{cat}</h3>
            <span className="text-xs" style={{color: 'var(--text-muted)'}}>{bms.length}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {bms.map(b => (
              <div key={b.id} className="card group flex items-center gap-3" style={{padding: '12px 14px'}}>
                <img src={getFavicon(b.url)} alt="" className="w-5 h-5 rounded flex-shrink-0"
                     onError={e => e.target.style.display='none'} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" style={{color: 'var(--text)'}}>{b.title}</p>
                  <p className="text-xs truncate" style={{color: 'var(--text-muted)'}}>
                    {new URL(b.url.startsWith('http') ? b.url : 'https://' + b.url).hostname}
                  </p>
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <a href={b.url} target="_blank" rel="noopener noreferrer"
                     className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded"
                     style={{color: 'var(--accent)'}}>
                    <ExternalLink size={13} />
                  </a>
                  <button onClick={() => deleteBm(b.id)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded"
                          style={{background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444'}}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {bookmarks.length === 0 && (
        <div className="text-center py-16" style={{color: 'var(--text-muted)'}}>
          <p className="text-3xl mb-2">🔖</p>
          <p className="font-medium">No bookmarks yet</p>
          <p className="text-sm mt-1">Save your go-to LeetCode, docs, and prep links</p>
        </div>
      )}
    </div>
  )
}
