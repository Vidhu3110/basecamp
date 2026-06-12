import { useState, useEffect, useCallback } from 'react'
import { api } from '../utils/api'
import { Plus, X, Check, Star, ChevronUp, Tv2, BookOpen, BookMarked, Edit2, Trash2, Zap } from 'lucide-react'
import { Card, Button, Input, EmptyState, PageTransition } from '../components/shared'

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
          className="text-yellow-400 transition-transform hover:scale-110 border-none bg-transparent cursor-pointer">
          <Star size={14} fill={(hover || value) > i ? 'currentColor' : 'none'} />
        </button>
      ))}
      {value && <span className="text-xs text-[var(--text-secondary)] ml-1.5 font-mono">{value}/10</span>}
    </div>
  )
}

function MediaCard({ item, onEdit, onDelete, onProgress }) {
  const statusMeta = (STATUS_OPTS[item.media_type] || STATUS_OPTS.anime).find(s => s.value === item.status)
  const pct = item.total_progress > 0 ? Math.min((item.current_progress / item.total_progress) * 100, 100) : null
  const label = PROGRESS_LABEL[item.media_type] || 'Progress'

  return (
    <Card className="overflow-hidden border border-[var(--border)] bg-[var(--surface)] p-0 flex flex-col justify-between group">
      {/* Cover */}
      <div className="relative h-36 bg-gradient-to-br from-[var(--accent)]/15 to-purple-900/10 overflow-hidden shrink-0">
        {item.cover_url ? (
          <img src={item.cover_url} alt={item.title} className="w-full h-full object-cover" onError={e => e.target.style.display = 'none'} />
        ) : (
          <div className="w-full h-full flex items-center justify-center opacity-25 text-[var(--accent)]">
            {(() => { const Icon = TYPE_ICON[item.media_type] || Tv2; return <Icon size={36} /> })()}
          </div>
        )}
        {/* Status badge */}
        <div className={`absolute top-2 right-2 bg-black/75 backdrop-blur-sm rounded-full px-2 py-0.5 text-[9px] font-bold border border-[var(--border)]/30 ${statusMeta?.color}`}>
          {statusMeta?.label}
        </div>
        {/* Action buttons */}
        <div className="absolute top-2 left-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={() => onEdit(item)} className="w-6 h-6 rounded-md bg-black/70 flex items-center justify-center text-[var(--text-secondary)] hover:text-white border-none cursor-pointer"><Edit2 size={11} /></button>
          <button onClick={() => onDelete(item.id)} className="w-6 h-6 rounded-md bg-black/70 flex items-center justify-center text-red-400 hover:text-red-300 border-none cursor-pointer"><Trash2 size={11} /></button>
        </div>
      </div>

      <div className="p-3 space-y-2 flex-grow flex flex-col justify-between">
        <div className="space-y-1">
          <h3 className="font-heading font-bold text-xs leading-snug line-clamp-2 text-[var(--text)]">{item.title}</h3>

          {/* Rating */}
          {item.rating && (
            <div className="flex items-center gap-1">
              <Star size={11} className="text-yellow-400 fill-current" />
              <span className="text-[10px] font-bold text-yellow-405 font-mono">{item.rating}/10</span>
            </div>
          )}
        </div>

        {/* Progress */}
        <div className="space-y-2 pt-1">
          <div className="space-y-1">
            <div className="flex justify-between text-[9px] text-[var(--text-secondary)] font-semibold font-mono">
              <span>{label}: {item.current_progress}{item.total_progress > 0 ? `/${item.total_progress}` : ''}</span>
              {pct !== null && <span>{Math.round(pct)}%</span>}
            </div>
            {pct !== null && (
              <div className="h-1 rounded-full bg-[var(--bg-2)] overflow-hidden border border-[var(--border)]/10">
                <div className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[#a78bfa] transition-all" style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>

          {/* +1 button */}
          {item.status !== 'completed' && item.status !== 'dropped' && (
            <button onClick={() => onProgress(item.id)}
              className="w-full py-1 rounded-lg bg-[var(--accent-light)] hover:bg-[var(--accent)] hover:text-black border border-[var(--accent)]/20 text-[var(--accent)] text-[10px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer">
              <Zap size={11} /> +1 {label.slice(0, -1)}
            </button>
          )}
        </div>
      </div>
    </Card>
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
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[1100] flex items-center justify-center p-4" onClick={onClose}>
      <div className="glass-l2 w-full max-w-md p-6 relative flex flex-col gap-4 max-h-[90vh] overflow-y-auto scrollbar-thin" onClick={e => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors border-none bg-transparent cursor-pointer">
          <X size={20} />
        </button>
        <h2 className="font-heading font-bold text-lg text-[var(--text)]">{editing ? 'Edit Media Tracker' : 'Add Media'}</h2>

        {/* Type selector */}
        <div className="flex gap-1.5 bg-[var(--glass)] rounded-xl p-1 border border-[var(--border)]">
          {['anime','manga','book'].map(t => {
            const Icon = TYPE_ICON[t]
            const isActive = form.media_type === t
            return (
              <button key={t} onClick={() => set('media_type', t)}
                className={`flex-grow py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all border-none cursor-pointer
                  ${isActive 
                    ? 'bg-[var(--accent)] text-black font-extrabold shadow-sm' 
                    : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text)]'}`}>
                <Icon size={12} /> {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            )
          })}
        </div>

        <div>
          <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block">Title *</label>
          <Input value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Attack on Titan" className="w-full text-sm" autoFocus />
        </div>

        {/* Status */}
        <div>
          <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block">Status</label>
          <select value={form.status} onChange={e => set('status', e.target.value)} className="input w-full cursor-pointer bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-xl py-2 px-3 focus:outline-none focus:border-[var(--accent)]">
            {(STATUS_OPTS[form.media_type] || STATUS_OPTS.anime).map(s => (
              <option key={s.value} value={s.value} className="bg-[var(--bg-2)] text-[var(--text)]">{s.label}</option>
            ))}
          </select>
        </div>

        {/* Progress */}
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block">Current {PROGRESS_LABEL[form.media_type]}</label>
            <Input type="number" min="0" value={form.current_progress} onChange={e => set('current_progress', parseInt(e.target.value) || 0)} className="w-full text-sm font-mono" />
          </div>
          <div className="flex-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block">Total (0 = unknown)</label>
            <Input type="number" min="0" value={form.total_progress} onChange={e => set('total_progress', parseInt(e.target.value) || 0)} className="w-full text-sm font-mono" />
          </div>
        </div>

        {/* Rating */}
        <div>
          <label className="text-xs font-semibold text-[var(--text-secondary)] mb-2 block">Rating</label>
          <StarRating value={form.rating} onChange={v => set('rating', v)} />
        </div>

        <div>
          <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block">Cover URL (optional)</label>
          <Input value={form.cover_url} onChange={e => set('cover_url', e.target.value)} placeholder="https://..." className="w-full text-xs" />
        </div>

        <div>
          <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block">Notes</label>
          <Input as="textarea" value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} className="w-full text-xs resize-none" />
        </div>

        <Button onClick={() => { if (form.title.trim()) onSave(form) }} variant="primary" className="w-full py-2.5 mt-2 flex items-center justify-center gap-2">
          <Check size={16} /> {editing ? 'Save Changes' : 'Add to List'}
        </Button>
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
    if (!confirm('Remove this item from tracker?')) return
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

  if (loading) return <div className="flex items-center justify-center h-64 text-[var(--text-secondary)] text-sm animate-pulse">Loading Media Database…</div>

  return (
    <PageTransition>
      <div className="space-y-6 max-w-6xl mx-auto pb-24">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
              <Tv2 size={26} className="text-[var(--accent)]" /> Media Tracker
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">Anime · Manga · Books — all your ongoing addictions 📺</p>
          </div>
          <Button onClick={() => setShowAdd(true)} variant="primary" className="flex items-center gap-2 py-2">
            <Plus size={16} /> Add Media
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {['anime','manga','book'].map(t => {
            const Icon = TYPE_ICON[t]
            const count = items.filter(i => i.media_type === t).length
            const active = items.filter(i => i.media_type === t && (i.status === 'watching' || i.status === 'reading')).length
            return (
              <Card key={t} hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center gap-4">
                <span className="p-3 rounded-xl bg-[var(--glass)] text-[var(--accent)] border border-[var(--border)]/55"><Icon size={20} /></span>
                <div>
                  <div className="text-lg font-black font-heading text-[var(--text)]">{count} {t}s</div>
                  <div className="text-xs text-[var(--text-secondary)] font-semibold mt-0.5">{active} currently active</div>
                </div>
              </Card>
            )
          })}
        </div>

        {/* Tabs switcher */}
        <div className="flex gap-1.5 bg-[var(--glass)] rounded-xl p-1 w-fit border border-[var(--border)]/40">
          {['anime','manga','book'].map(t => {
            const Icon = TYPE_ICON[t]
            const isActive = activeTab === t
            return (
              <button key={t} onClick={() => setActiveTab(t)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all border-none cursor-pointer
                  ${isActive 
                    ? 'bg-[var(--accent)] text-black font-extrabold shadow-sm' 
                    : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text)]'}`}>
                <Icon size={13} /> {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            )
          })}
        </div>

        {/* Media grid by status */}
        {Object.keys(grouped).length === 0 ? (
          <EmptyState 
            icon={Tv2}
            iconColor="var(--accent)"
            title={`No ${activeTab}s tracked`}
            description={`Start tracking your favorite ${activeTab} series and monitor your progress.`}
            actionLabel="Add First Item"
            onAction={() => setShowAdd(true)}
          />
        ) : (
          <div className="space-y-8">
            {Object.entries(grouped).map(([status, grpItems]) => (
              <div key={status} className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-[var(--text-secondary)] font-heading uppercase tracking-wider">{STATUS_LABELS[status]}</span>
                  <div className="flex-1 h-px bg-[var(--border)]/20" />
                  <span className="text-xs text-[var(--text-muted)] font-mono">{grpItems.length}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                  {grpItems.map(item => (
                    <MediaCard key={item.id} item={item} onEdit={i => { setEditing(i); setShowAdd(true) }} onDelete={del} onProgress={progress} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {showAdd && <AddModal onClose={() => { setShowAdd(false); setEditing(null) }} onSave={save} editing={editing} />}
      </div>
    </PageTransition>
  )
}
