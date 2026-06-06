import { useState, useEffect, useCallback } from 'react'
import { api } from '../utils/api'
import { Plus, X, Check, Star, ChevronUp, Tv2, BookOpen, BookMarked, Edit2, Trash2, Zap } from 'lucide-react'

const STATUS_OPTS = {
  anime: [
    { value: 'watching',      label: '▶ Watching',       color: 'text-blue-400' },
    { value: 'completed',     label: '✓ Completed',      color: 'text-emerald-400' },
    { value: 'plan_to_watch', label: '📌 Plan to Watch', color: 'text-yellow-400' },
    { value: 'dropped',       label: '✗ Dropped',        color: 'text-red-400' },
  ],
  manga: [
    { value: 'reading',       label: '📖 Reading',       color: 'text-blue-400' },
    { value: 'completed',     label: '✓ Completed',      color: 'text-emerald-400' },
    { value: 'plan_to_read',  label: '📌 Plan to Read',  color: 'text-yellow-400' },
    { value: 'dropped',       label: '✗ Dropped',        color: 'text-red-400' },
  ],
  book: [
    { value: 'reading',       label: '📖 Reading',       color: 'text-blue-400' },
    { value: 'completed',     label: '✓ Completed',      color: 'text-emerald-400' },
    { value: 'plan_to_read',  label: '📌 Plan to Read',  color: 'text-yellow-400' },
    { value: 'dropped',       label: '✗ Dropped',        color: 'text-red-400' },
  ],
}

const TYPE_ICON = { anime: Tv2, manga: BookMarked, book: BookOpen }

const PROGRESS_LABEL = { anime: 'Episodes', manga: 'Chapters', book: 'Pages' }

function StarRating({ value, onChange }) {
  const [hover, setHover] = useState(0)
  return (
    <div className="flex gap-0.5">
      {[...Array(10)].map((_, i) => (
        <button key={i} type="button"
          onMouseEnter={() => setHover(i + 1)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onChange?.(i + 1 === value ? null : i + 1)}
          className="text-yellow-400 transition-transform hover:scale-110">
          <Star size={14} fill={(hover || value) > i ? 'currentColor' : 'none'} />
        </button>
      ))}
      {value && <span className="text-xs text-foreground-muted ml-1">{value}/10</span>}
    </div>
  )
}

function MediaCard({ item, onEdit, onDelete, onProgress }) {
  const statusMeta = (STATUS_OPTS[item.media_type] || STATUS_OPTS.anime).find(s => s.value === item.status)
  const pct = item.total_progress > 0 ? Math.min((item.current_progress / item.total_progress) * 100, 100) : null
  const label = PROGRESS_LABEL[item.media_type] || 'Progress'

  return (
    <div className="glass rounded-xl overflow-hidden group hover:border-border-strong transition-all">
      {/* Cover */}
      <div className="relative h-36 bg-gradient-to-br from-[var(--accent)]/30 to-purple-900/20 overflow-hidden">
        {item.cover_url ? (
          <img src={item.cover_url} alt={item.title} className="w-full h-full object-cover" onError={e => e.target.style.display = 'none'} />
        ) : (
          <div className="w-full h-full flex items-center justify-center opacity-20">
            {(() => { const Icon = TYPE_ICON[item.media_type] || Tv2; return <Icon size={48} /> })()}
          </div>
        )}
        {/* Status badge */}
        <div className={`absolute top-2 right-2 bg-black/70 backdrop-blur-sm rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusMeta?.color}`}>
          {statusMeta?.label}
        </div>
        {/* Action buttons */}
        <div className="absolute top-2 left-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={() => onEdit(item)} className="w-6 h-6 rounded-md bg-black/70 flex items-center justify-center text-foreground-muted hover:text-foreground"><Edit2 size={11} /></button>
          <button onClick={() => onDelete(item.id)} className="w-6 h-6 rounded-md bg-black/70 flex items-center justify-center text-red-400 hover:text-red-300"><Trash2 size={11} /></button>
        </div>
      </div>

      <div className="p-3 space-y-2">
        <h3 className="font-semibold text-sm leading-tight line-clamp-2">{item.title}</h3>

        {/* Rating */}
        {item.rating && (
          <div className="flex items-center gap-1">
            <Star size={12} className="text-yellow-400" fill="currentColor" />
            <span className="text-xs font-bold text-yellow-400">{item.rating}/10</span>
          </div>
        )}

        {/* Progress */}
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] text-foreground-muted">
            <span>{label}: {item.current_progress}{item.total_progress > 0 ? `/${item.total_progress}` : ''}</span>
            {pct !== null && <span>{Math.round(pct)}%</span>}
          </div>
          {pct !== null && (
            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${pct}%` }} />
            </div>
          )}
        </div>

        {/* +1 button */}
        {item.status !== 'completed' && item.status !== 'dropped' && (
          <button onClick={() => onProgress(item.id)}
            className="w-full py-1.5 rounded-lg bg-[var(--accent-light)] text-[var(--accent)] text-xs font-semibold hover:bg-[var(--accent)] hover:text-white transition-all flex items-center justify-center gap-1">
            <Zap size={12} /> +1 {label.slice(0, -1)}
          </button>
        )}
      </div>
    </div>
  )
}

function AddModal({ onClose, onSave, editing }) {
  const [form, setForm] = useState(editing || {
    media_type: 'anime', title: '', status: 'watching',
    current_progress: 0, total_progress: 0, rating: null,
    notes: '', cover_url: '', started_at: ''
  })
  const set = (k, v) => setForm(f => ({
    ...f, [k]: v,
    ...(k === 'media_type' ? { status: k === 'anime' ? 'watching' : 'reading' } : {})
  }))

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="glass rounded-2xl w-full max-w-md p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-lg">{editing ? 'Edit Entry' : 'Add Media'}</h2>
          <button onClick={onClose} className="icon-btn"><X size={18} /></button>
        </div>

        {/* Type */}
        <div className="flex gap-2 bg-white/5 rounded-xl p-1">
          {['anime','manga','book'].map(t => {
            const Icon = TYPE_ICON[t]
            return (
              <button key={t} onClick={() => set('media_type', t)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${form.media_type === t ? 'bg-[var(--accent)] text-white' : 'text-foreground-muted hover:text-foreground'}`}>
                <Icon size={12} /> {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            )
          })}
        </div>

        <div>
          <label className="text-xs text-foreground-muted mb-1 block">Title *</label>
          <input value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Attack on Titan" className="input w-full" autoFocus />
        </div>

        {/* Status */}
        <div>
          <label className="text-xs text-foreground-muted mb-1 block">Status</label>
          <select value={form.status} onChange={e => set('status', e.target.value)} className="input w-full">
            {(STATUS_OPTS[form.media_type] || STATUS_OPTS.anime).map(s => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>

        {/* Progress */}
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="text-xs text-foreground-muted mb-1 block">Current {PROGRESS_LABEL[form.media_type]}</label>
            <input type="number" min="0" value={form.current_progress} onChange={e => set('current_progress', parseInt(e.target.value) || 0)} className="input w-full" />
          </div>
          <div className="flex-1">
            <label className="text-xs text-foreground-muted mb-1 block">Total (0 = unknown)</label>
            <input type="number" min="0" value={form.total_progress} onChange={e => set('total_progress', parseInt(e.target.value) || 0)} className="input w-full" />
          </div>
        </div>

        {/* Rating */}
        <div>
          <label className="text-xs text-foreground-muted mb-2 block">Rating</label>
          <StarRating value={form.rating} onChange={v => set('rating', v)} />
        </div>

        <div>
          <label className="text-xs text-foreground-muted mb-1 block">Cover URL (optional)</label>
          <input value={form.cover_url} onChange={e => set('cover_url', e.target.value)} placeholder="https://..." className="input w-full" />
        </div>

        <div>
          <label className="text-xs text-foreground-muted mb-1 block">Notes</label>
          <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} className="input w-full resize-none" />
        </div>

        <button onClick={() => { if (form.title.trim()) onSave(form) }} className="btn-primary flex items-center justify-center gap-2">
          <Check size={16} /> {editing ? 'Save Changes' : 'Add to List'}
        </button>
      </div>
    </div>
  )
}

export default function MediaTrackerPage() {
  const [items, setItems]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [activeTab, setActiveTab] = useState('anime')
  const [showAdd, setShowAdd]   = useState(false)
  const [editing, setEditing]   = useState(null)

  const load = useCallback(async () => {
    try { setItems(await api.getMedia()) } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const save = async (form) => {
    if (editing) await api.updateMedia(editing.id, form)
    else await api.createMedia(form)
    setShowAdd(false); setEditing(null); load()
  }

  const del = async (id) => {
    if (!confirm('Remove from list?')) return
    await api.deleteMedia(id); load()
  }

  const progress = async (id) => {
    await api.incrementMedia(id); load()
  }

  const byType = items.filter(i => i.media_type === activeTab)

  // Group by status order
  const ORDER = ['watching','reading','plan_to_watch','plan_to_read','completed','dropped']
  const grouped = ORDER.reduce((acc, s) => {
    const grp = byType.filter(i => i.status === s)
    if (grp.length) acc[s] = grp
    return acc
  }, {})

  const STATUS_LABELS = {
    watching: '▶ Watching', reading: '📖 Reading',
    plan_to_watch: '📌 Plan to Watch', plan_to_read: '📌 Plan to Read',
    completed: '✓ Completed', dropped: '✗ Dropped',
  }

  if (loading) return <div className="flex items-center justify-center h-64 text-foreground-muted text-sm">Loading…</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Tv2 size={24} className="text-[var(--accent)]" /> Media Tracker</h1>
          <p className="text-foreground-muted text-sm mt-1">Anime · Manga · Books — all your ongoing addictions 📺</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Add Media
        </button>
      </div>

      {/* Stats */}
      <div className="flex gap-3 flex-wrap">
        {['anime','manga','book'].map(t => {
          const Icon = TYPE_ICON[t]
          const count = items.filter(i => i.media_type === t).length
          const active = items.filter(i => i.media_type === t && (i.status === 'watching' || i.status === 'reading')).length
          return (
            <div key={t} className="glass rounded-xl px-4 py-3 flex items-center gap-3">
              <Icon size={18} className="text-[var(--accent)]" />
              <div>
                <div className="text-sm font-bold">{count} {t}s</div>
                <div className="text-[10px] text-foreground-muted">{active} active</div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-white/5 rounded-xl p-1 w-fit">
        {['anime','manga','book'].map(t => {
          const Icon = TYPE_ICON[t]
          return (
            <button key={t} onClick={() => setActiveTab(t)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${activeTab === t ? 'bg-[var(--accent)] text-white' : 'text-foreground-muted hover:text-foreground'}`}>
              <Icon size={14} /> {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          )
        })}
      </div>

      {/* Media grid by status */}
      {Object.keys(grouped).length === 0 ? (
        <div className="glass rounded-xl p-12 text-center text-foreground-muted">
          <Tv2 size={40} className="mx-auto mb-3 opacity-30" />
          <p>No {activeTab}s tracked yet. Add your first one!</p>
        </div>
      ) : (
        Object.entries(grouped).map(([status, grpItems]) => (
          <div key={status}>
            <div className="flex items-center gap-3 mb-3">
              <span className="text-sm font-semibold text-foreground-muted">{STATUS_LABELS[status]}</span>
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-foreground-muted">{grpItems.length}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {grpItems.map(item => (
                <MediaCard key={item.id} item={item} onEdit={i => { setEditing(i); setShowAdd(true) }} onDelete={del} onProgress={progress} />
              ))}
            </div>
          </div>
        ))
      )}

      {showAdd && <AddModal onClose={() => { setShowAdd(false); setEditing(null) }} onSave={save} editing={editing} />}
    </div>
  )
}
