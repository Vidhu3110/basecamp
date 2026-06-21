import { useState, useEffect, useRef, useCallback } from 'react'
import { api } from '../utils/api'
import { useToast } from './Toast'
import {
  Search, FileText, CheckSquare, Code2, Bookmark, Download,
  Home, Brain, Mail, LayoutDashboard, ArrowRight, Hash,
  Sparkles, Timer, Flame, CalendarClock, RotateCcw, Mic, BookOpen,
} from 'lucide-react'

const QUICK_ACTIONS = [
  { id: 'qa-pomodoro',  label: 'Start Pomodoro',        icon: Timer,         sub: 'Quick action', page: 'pomodoro' },
  { id: 'qa-interview', label: 'Start Mock Interview',  icon: Mic,           sub: 'Quick action', page: 'prep-hub', hubTab: 'interview' },
  { id: 'qa-habit',     label: 'Log Habits',            icon: Flame,         sub: 'Quick action', page: 'habits' },
  { id: 'qa-timetable', label: 'Edit Timetable',        icon: CalendarClock, sub: 'Quick action', page: 'timetable' },
  { id: 'qa-revision',  label: 'Open Revision Queue',   icon: RotateCcw,     sub: 'Quick action', page: 'prep-hub', hubTab: 'leetcode' },
]

// Simple fuzzy match: all query chars appear in order
function fuzzyMatch(query, text) {
  const q = query.toLowerCase(), t = text.toLowerCase()
  if (t.includes(q)) return true
  let i = 0
  for (const ch of t) { if (ch === q[i]) i++ ; if (i === q.length) return true }
  return i === q.length
}

const NAV_PAGES = [
  { id: 'home',       label: 'Home',           icon: Home,            sub: 'Page' },
  { id: 'prep-hub',   label: 'Interview Hub',  icon: Sparkles,        sub: 'LeetCode · Flashcards · SD · Mocks' },
  { id: 'todos',      label: 'Tasks / Kanban', icon: CheckSquare,     sub: 'Page' },
  { id: 'notes',      label: 'Notes',          icon: FileText,        sub: 'Page' },
  { id: 'draw',       label: 'Drawing Board',  icon: LayoutDashboard, sub: 'Page' },
  { id: 'documents',  label: 'Doc Vault',      icon: FileText,        sub: 'Page' },
  { id: 'bookmarks',  label: 'Bookmarks',      icon: Bookmark,        sub: 'Page' },
  { id: 'pomodoro',   label: 'Pomodoro',       icon: Timer,           sub: 'Page' },
  { id: 'habits',     label: 'Habits',         icon: Flame,           sub: 'Page' },
  { id: 'ai',         label: 'AI Assistant',   icon: Brain,           sub: 'Page' },
]

export default function CommandPalette({ open, onClose, onNavigate }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [allData, setAllData] = useState(null)
  const [selected, setSelected] = useState(0)
  const [loading, setLoading] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const inputRef = useRef(null)
  const toast = useToast()

  // Natural-language quick entry — free text falls through here
  const runQuickEntry = useCallback(async (text) => {
    setAiBusy(true)
    try {
      const res = await api.quickEntry(text)
      if (!res.results?.length) {
        toast.warning(res.message || "Couldn't parse that into an action")
        return
      }
      for (const r of res.results) {
        if (r.error) { toast.error(r.label); continue }
        if (r.navigate) {
          if (r.navigate === 'pomodoro' && r.minutes) localStorage.setItem('pomodoro_autostart', String(r.minutes))
          onNavigate(r.navigate)
          toast.success(r.label)
        } else {
          toast.success(r.label, 6000, r.undo ? {
            label: 'Undo',
            onClick: () => api.undoAction(r.undo).then(() => toast.info('Undone')).catch(() => toast.error('Undo failed')),
          } : null)
        }
      }
      setAllData(null) // refetch palette data next open
      onClose()
    } catch (e) {
      toast.error(e.message || 'Quick entry failed')
    } finally {
      setAiBusy(false)
    }
  }, [onNavigate, onClose, toast])

  // Fetch all data once when first opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30)
      setQuery('')
      setSelected(0)
      if (!allData) {
        setLoading(true)
        Promise.all([api.getNotes(), api.getTodos(), api.getLeetcode(), api.getBookmarks()])
          .then(([notes, todos, lc, bookmarks]) => setAllData({ notes, todos, lc, bookmarks }))
          .catch(() => {})
          .finally(() => setLoading(false))
      }
    }
  }, [open])

  // Re-run search whenever query or data changes
  useEffect(() => {
    if (!query.trim()) {
      setResults([
        ...NAV_PAGES.map(p => ({ ...p, type: 'page' })),
        ...QUICK_ACTIONS.map(a => ({ ...a, type: 'action' })),
      ])
      setSelected(0)
      return
    }
    const q = query.toLowerCase()

    const pageHits = NAV_PAGES
      .filter(p => fuzzyMatch(q, p.label))
      .map(p => ({ ...p, type: 'page' }))

    const actionHits = QUICK_ACTIONS
      .filter(a => fuzzyMatch(q, a.label))
      .map(a => ({ ...a, type: 'action' }))

    const isHldNote = (n) => {
      const f = (n.folder || '').toUpperCase()
      return ['HLD', 'LLD', 'SYSTEM DESIGN'].includes(f) || (n.tags && n.tags.some(t => ['hld', 'lld', 'system design'].includes(t.toLowerCase())))
    }

    const noteHits = (allData?.notes || [])
      .filter(n => n.title.toLowerCase().includes(q) || n.content?.toLowerCase().includes(q))
      .slice(0, 5)
      .map(n => {
        const isHld = isHldNote(n)
        return {
          type: isHld ? 'hld' : 'note',
          id: `${isHld ? 'hld' : 'note'}-${n.id}`,
          label: n.title,
          sub: `📁 ${n.folder}`,
          icon: FileText,
          page: isHld ? 'hld' : 'notes'
        }
      })

    const todoHits = (allData?.todos || [])
      .filter(t => t.title.toLowerCase().includes(q))
      .slice(0, 4)
      .map(t => ({ type: 'todo', id: `todo-${t.id}`, label: t.title, sub: `${t.status} · ${t.priority}`, icon: CheckSquare, page: 'todos' }))

    const lcHits = (allData?.lc || [])
      .filter(p => p.title.toLowerCase().includes(q) || p.tags?.some(tag => tag.toLowerCase().includes(q)))
      .slice(0, 4)
      .map(p => ({ type: 'lc', id: `lc-${p.id}`, label: p.title, sub: p.difficulty, icon: Code2, page: 'leetcode' }))

    const matchingBookmarks = (allData?.bookmarks || [])
      .filter(b => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q) || b.category.toLowerCase().includes(q))

    const bmHits = matchingBookmarks
      .slice(0, 3)
      .map(b => ({ type: 'bookmark', id: `bm-${b.id}`, label: b.title, sub: `🔖 ${b.category}`, icon: Bookmark, page: 'bookmarks' }))

    const bmDownloadHits = matchingBookmarks
      .slice(0, 2)
      .map(b => ({
        type: 'bookmark-download',
        id: `bm-dl-${b.id}`,
        bookmarkId: b.id,
        label: `Download page: ${b.title}`,
        sub: b.url,
        icon: Download,
      }))

    const hits = [...pageHits, ...actionHits, ...noteHits, ...todoHits, ...lcHits, ...bmHits, ...bmDownloadHits]
    // Free text always offers the AI quick-entry fallthrough (first when nothing else matches)
    const aiRow = {
      type: 'ai', id: 'ai-quick-entry', icon: Sparkles,
      label: `Create with AI: “${query}”`,
      sub: 'e.g. "add habit drink water daily" · "add task review PR friday high priority"',
    }
    setResults(hits.length === 0 ? [aiRow] : [...hits, aiRow])
    setSelected(0)
  }, [query, allData])

  const handleSelect = useCallback((item) => {
    if (item.type === 'ai') {
      runQuickEntry(query)
      return
    }
    if (item.type === 'bookmark-download') {
      api.downloadBookmarkPage(item.bookmarkId)
        .then(({ blob, filename }) => {
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = filename
          a.click()
          URL.revokeObjectURL(url)
          toast.success('Page downloaded')
        })
        .catch((err) => toast.error(typeof err === 'string' ? err : 'Could not download page'))
      onClose()
      return
    }
    if (item.id && item.page) {
      const cleanId = String(item.id).replace(/^[a-z]+-/, '')
      localStorage.setItem('dashboard_pending_item_select', cleanId)
    }
    onNavigate(item.page || item.id, item.hubTab)
    onClose()
  }, [onNavigate, onClose, query, runQuickEntry, toast])

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown')  { e.preventDefault(); setSelected(s => Math.min(s + 1, results.length - 1)) }
    if (e.key === 'ArrowUp')    { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)) }
    if (e.key === 'Enter' && results[selected]) handleSelect(results[selected])
    if (e.key === 'Escape') onClose()
  }

  if (!open) return null

  const TYPE_LABELS = {
    page: 'Page', action: 'Action', ai: 'AI', note: 'Note', hld: 'System Design',
    todo: 'Task', lc: 'LeetCode', bookmark: 'Bookmark', 'bookmark-download': 'Download',
  }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 10000,
        display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
        paddingTop: '14vh',
        background: 'rgba(0,0,0,0.42)', backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      }}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="glass-l2 scale-in"
        style={{
          width: '580px', maxWidth: '92vw',
          maxHeight: '62vh', display: 'flex', flexDirection: 'column',
          overflow: 'hidden',
        }}
        onMouseDown={e => e.stopPropagation()}
      >
        {/* Search input */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: '12px',
          padding: '15px 18px', borderBottom: '1px solid var(--border)',
        }}>
          <Search size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search everything or navigate…"
            style={{
              flex: 1, background: 'none', border: 'none', outline: 'none',
              fontSize: '0.95rem', color: 'var(--text)', fontFamily: 'inherit',
              letterSpacing: '-0.01em',
            }}
          />
          {aiBusy && (
            <span style={{ fontSize: '0.7rem', color: 'var(--accent)', fontWeight: 700, flexShrink: 0 }}>AI…</span>
          )}
          {loading && (
            <div style={{ width: '14px', height: '14px', borderRadius: '50%', border: '2px solid var(--accent)', borderTopColor: 'transparent', animation: 'spin 0.6s linear infinite' }} />
          )}
          <kbd style={{
            fontSize: '0.68rem', color: 'var(--text-muted)', background: 'var(--glass)',
            padding: '2px 7px', borderRadius: '5px', border: '1px solid var(--border)',
            flexShrink: 0,
          }}>esc</kbd>
        </div>

        {/* Results list */}
        <div style={{ overflowY: 'auto', padding: '6px' }}>
          {results.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              No results for "{query}"
            </div>
          ) : results.map((item, i) => {
            const Icon = item.icon || Hash
            const isSelected = i === selected
            return (
              <button
                key={item.id || `${item.type}-${item.label}`}
                onClick={() => handleSelect(item)}
                onMouseEnter={() => setSelected(i)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: '11px',
                  padding: '9px 12px', borderRadius: '10px', cursor: 'pointer',
                  background: isSelected ? 'var(--accent-light)' : 'transparent',
                  border: `1px solid ${isSelected ? 'rgba(var(--accent-rgb), 0.15)' : 'transparent'}`,
                  color: 'var(--text)', textAlign: 'left', transition: 'all 0.1s',
                }}
              >
                <div style={{
                  width: '30px', height: '30px', borderRadius: '8px', flexShrink: 0,
                  background: isSelected ? 'var(--accent)' : 'var(--glass)',
                  border: '1px solid var(--border)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icon size={13} style={{ color: isSelected ? '#fff' : 'var(--text-muted)' }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{
                    fontSize: '0.875rem', fontWeight: 500,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    color: 'var(--text)',
                  }}>
                    {item.label}
                  </p>
                  {item.sub && (
                    <p style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: '1px' }}>
                      {TYPE_LABELS[item.type] || item.type} · {item.sub}
                    </p>
                  )}
                </div>
                {isSelected && <ArrowRight size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
              </button>
            )
          })}
        </div>

        {/* Footer */}
        <div style={{
          padding: '8px 16px', borderTop: '1px solid var(--border)',
          display: 'flex', gap: '16px', alignItems: 'center',
        }}>
          {[['↑↓', 'navigate'], ['↵', 'go'], ['esc', 'close']].map(([key, desc]) => (
            <div key={key} style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
              <kbd style={{ fontSize: '0.67rem', color: 'var(--text-muted)', background: 'var(--glass)', padding: '2px 6px', borderRadius: '4px', border: '1px solid var(--border)' }}>{key}</kbd>
              <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>{desc}</span>
            </div>
          ))}
          <span style={{ marginLeft: 'auto', fontSize: '0.71rem', color: 'var(--text-muted-2)' }}>
            {results.length} result{results.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
