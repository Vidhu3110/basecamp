import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { consumeSearchJump } from '../hooks/useSearchJump'
import { useToast } from '../components/Toast'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Plus, ExternalLink, Trash2, Search, Tag, X, CheckCircle, Clock, Circle,
  Code2, Loader, BookOpen, Edit3, Check, CornerDownLeft,
  RotateCcw, ChevronLeft, Sparkles,
} from 'lucide-react'

const STATUS_MAP = {
  todo:        { label: 'To Do',       icon: Circle,      next: 'in_progress' },
  in_progress: { label: 'In Progress', icon: Clock,       next: 'done' },
  done:        { label: 'Done',        icon: CheckCircle, next: 'todo' },
}

const DIFF_CLASS = {
  Easy: 'lc-diff-easy',
  Medium: 'lc-diff-medium',
  Hard: 'lc-diff-hard',
}

// ── Premium sub-components ───────────────────────────────────────────────────

function CircularProgressRing({ value, size = 52, stroke = 3, color = 'var(--lc-indigo)', children }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c - (Math.min(100, Math.max(0, value)) / 100) * c
  return (
    <div className="lc-stat-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--lc-ring-track)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={color} strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.16,1,0.3,1)' }}
        />
      </svg>
      <div className="lc-stat-ring-label">{children}</div>
    </div>
  )
}

function DifficultyBadge({ difficulty }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${DIFF_CLASS[difficulty] || ''}`}>
      {difficulty}
    </span>
  )
}

function PremiumStatsHeader({ stats, pct }) {
  const solvedPct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0
  return (
    <div className="px-5 md:px-6 pt-5 md:pt-6 pb-4 border-b border-[var(--lc-border)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-5">
          <CircularProgressRing value={solvedPct} color="var(--lc-emerald)">
            <span className="text-[11px] font-bold font-mono text-[var(--lc-text)] leading-none">
              {stats.done}<span className="text-[var(--lc-text-muted)]">/{stats.total}</span>
            </span>
            <span className="text-[8px] font-bold uppercase tracking-[0.14em] text-[var(--lc-text-muted)]">Solved</span>
          </CircularProgressRing>
          <CircularProgressRing value={pct} color="var(--lc-indigo)">
            <span className="text-[13px] font-bold font-mono text-[var(--lc-indigo-light)] leading-none">{pct}%</span>
            <span className="text-[8px] font-bold uppercase tracking-[0.14em] text-[var(--lc-text-muted)]">Success</span>
          </CircularProgressRing>
        </div>
        <div className="flex-1 max-w-md sm:ml-auto">
          <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--lc-text-muted)] mb-2">
            <span>Overall progress</span>
            <span className="text-[var(--lc-text-secondary)]">{stats.done} of {stats.total} complete</span>
          </div>
          <div className="lc-progress-gradient">
            <div style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
    </div>
  )
}

function FilterBar({ search, setSearch, filterDiff, setFilterDiff, filterStatus, setFilterStatus, onAdd }) {
  return (
    <div className="px-5 md:px-6 py-4 border-b border-[var(--lc-border)] bg-[var(--lc-toolbar-bg)]">
      <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
        <div className="flex flex-1 gap-2.5 items-center max-w-xl">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--lc-text-muted)] pointer-events-none" />
            <input
              className="lc-search"
              placeholder="Search problems or tags…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button type="button" onClick={onAdd} className="lc-btn-primary shrink-0">
            <Plus size={14} strokeWidth={2.5} />
            Add Problem
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--lc-text-faint)] hidden sm:block">Difficulty</span>
            <div className="lc-segment">
              {['All', 'Easy', 'Medium', 'Hard'].map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setFilterDiff(d)}
                  className={`lc-segment-btn ${filterDiff === d ? 'active' : ''} ${filterDiff === d && d !== 'All' ? `diff-${d.toLowerCase()}` : ''}`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--lc-text-faint)] hidden sm:block">Status</span>
            <div className="lc-segment">
              {[
                ['All', 'All'],
                ['todo', 'To Do'],
                ['in_progress', 'Active'],
                ['done', 'Done'],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFilterStatus(val)}
                  className={`lc-segment-btn ${filterStatus === val ? 'active' : ''} ${filterStatus === val && val === 'done' ? 'status-done' : ''}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function TagFilterRow({ allTags, filterTag, setFilterTag }) {
  if (allTags.length === 0) return null
  return (
    <div className="px-5 md:px-6 py-3 border-b border-[var(--lc-border)] flex flex-wrap items-center gap-2">
      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--lc-text-faint)] mr-1">Tags</span>
      <button type="button" onClick={() => setFilterTag('All')} className={`lc-tag ${filterTag === 'All' ? 'active' : ''}`}>
        All
      </button>
      {allTags.map(t => (
        <button
          key={t}
          type="button"
          onClick={() => setFilterTag(t)}
          className={`lc-tag ${filterTag === t ? 'active' : ''}`}
        >
          #{t}
        </button>
      ))}
    </div>
  )
}

function ProblemRow({ problem, onOpen, onToggleStatus, onDelete }) {
  const S = STATUS_MAP[problem.status] || STATUS_MAP.todo
  const Icon = S.icon
  const isDone = problem.status === 'done'

  return (
    <div
      className={`lc-problem-row group ${isDone ? 'is-done' : ''}`}
      onClick={() => onOpen(problem)}
    >
      <button
        type="button"
        className={`lc-status-btn ${problem.status}`}
        onClick={e => { e.stopPropagation(); onToggleStatus(problem) }}
        title={`Status: ${S.label} — click to advance`}
      >
        {isDone ? (
          <Check size={14} strokeWidth={3} />
        ) : problem.status === 'in_progress' ? (
          <Clock size={14} />
        ) : null}
      </button>

      <div className="flex-1 min-w-0">
        <h3 className={`text-[15px] font-semibold tracking-tight truncate transition-colors ${isDone ? 'text-[var(--lc-text-secondary)]' : 'text-[var(--lc-text)] group-hover:text-[var(--lc-text)]'}`}>
          {problem.title}
        </h3>
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {(problem.tags || []).length > 0 ? (
            problem.tags.slice(0, 5).map(t => (
              <span key={t} className="lc-row-tag">#{t}</span>
            ))
          ) : (
            <span className="text-[10px] text-[var(--lc-text-faint)]">No tags</span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <DifficultyBadge difficulty={problem.difficulty} />
        <button
          type="button"
          onClick={e => { e.stopPropagation(); onDelete(problem.id, problem.title) }}
          className="opacity-0 group-hover:opacity-100 p-2 rounded-lg text-[var(--lc-text-muted)] hover:text-[var(--lc-rose)] hover:bg-[var(--lc-danger-hover-bg)] transition-all border-none cursor-pointer"
          title="Delete problem"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  )
}

function AddProblemForm({ form, setForm, tagInput, setTagInput, fetching, showForm, setShowForm, onUrlInput, onSearchFetch, onAddTag, onCreate }) {
  if (!showForm) return null
  return (
    <div className="mx-5 md:mx-6 mt-4 p-5 rounded-2xl border border-[var(--lc-highlight-border)] bg-[var(--lc-highlight-bg)]">
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-[var(--lc-indigo-light)]" />
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--lc-text-secondary)]">Add LeetCode Problem</p>
        </div>
        <button type="button" onClick={() => setShowForm(false)} className="p-1.5 rounded-lg text-[var(--lc-text-muted)] hover:text-[var(--lc-text)] hover:bg-[var(--lc-overlay-hover)] border-none cursor-pointer transition-colors">
          <X size={14} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                className="lc-search !pl-3"
                placeholder="Paste LeetCode URL or enter title…"
                value={form.url || form.title}
                onChange={e => onUrlInput(e.target.value)}
                autoFocus
              />
              {fetching && (
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                  <Loader size={14} className="text-[var(--lc-indigo-light)] animate-spin" />
                </div>
              )}
            </div>
            <button
              type="button"
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--lc-border-strong)] bg-[var(--lc-overlay)] text-[var(--lc-text-secondary)] hover:text-[var(--lc-text)] hover:bg-[var(--lc-overlay-hover)] cursor-pointer transition-colors shrink-0"
              onClick={onSearchFetch}
              disabled={fetching || !(form.url || form.title).trim()}
            >
              Fetch
            </button>
          </div>
          {form.url && (
            <input
              className="lc-search !pl-3"
              placeholder="Problem title"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            />
          )}
        </div>

        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <select
              className="lc-search !pl-3 cursor-pointer"
              value={form.difficulty}
              onChange={e => setForm(f => ({ ...f, difficulty: e.target.value }))}
            >
              {['Easy', 'Medium', 'Hard'].map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <select
              className="lc-search !pl-3 cursor-pointer"
              value={form.status}
              onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
            </select>
          </div>
          <input
            className="lc-search !pl-3"
            placeholder="Add tag — deque, bfs, dp (Enter)"
            value={tagInput}
            onChange={e => setTagInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && onAddTag()}
          />
        </div>
      </div>

      {form.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {form.tags.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setForm(f => ({ ...f, tags: f.tags.filter(x => x !== t) }))}
              className="lc-tag active flex items-center gap-1"
            >
              #{t} <X size={9} />
            </button>
          ))}
        </div>
      )}

      <button type="button" className="lc-btn-primary w-full mt-4 py-2.5" onClick={onCreate}>
        Create Problem Entry
      </button>
    </div>
  )
}

// ── Main page ──────────────────────────────────────────────────────────────────

export default function LeetCodePage({ setActive }) {
  const toast = useToast()
  const [problems, setProblems] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ title: '', url: '', difficulty: 'Medium', status: 'todo', tags: [], notes: '', description: '' })
  const [tagInput, setTagInput] = useState('')
  const [detailTagInput, setDetailTagInput] = useState('')
  const [search, setSearch] = useState('')
  const [filterDiff, setFilterDiff] = useState('All')
  const [filterStatus, setFilterStatus] = useState('All')
  const [filterTag, setFilterTag] = useState('All')
  const [selected, setSelected] = useState(null)
  const [editNotes, setEditNotes] = useState(false)
  const [notesDraft, setNotesDraft] = useState('')
  const [fetching, setFetching] = useState(false)
  const [view, setView] = useState('list')
  const [activeTab, setActiveTab] = useState('description')
  const [dryRunLoading, setDryRunLoading] = useState(false)

  useEffect(() => {
    const onStart = (e) => {
      if (selected?.id === e.detail?.problemId) setDryRunLoading(true)
    }
    const onEnd = (e) => {
      if (selected?.id === e.detail?.problemId) setDryRunLoading(false)
    }
    const onUpdated = (e) => {
      const { problemId, notes } = e.detail || {}
      if (!problemId || !notes) return
      setProblems(prev => prev.map(x => x.id === problemId ? { ...x, notes } : x))
      if (selected?.id === problemId) {
        setSelected(prev => ({ ...prev, notes }))
        setDryRunLoading(false)
        setActiveTab('notes')
        setEditNotes(false)
      }
    }
    window.addEventListener('leetcode-dry-run-start', onStart)
    window.addEventListener('leetcode-dry-run-end', onEnd)
    window.addEventListener('leetcode-dry-run-updated', onUpdated)
    return () => {
      window.removeEventListener('leetcode-dry-run-start', onStart)
      window.removeEventListener('leetcode-dry-run-end', onEnd)
      window.removeEventListener('leetcode-dry-run-updated', onUpdated)
    }
  }, [selected?.id])

  useEffect(() => {
    api.getLeetcode().then(data => {
      setProblems(data)
      const jump = consumeSearchJump('leetcode')
      if (jump) {
        const p = data.find(x => x.id === jump.id)
        if (p) {
          setSelected(p)
          setView('detail')
        }
      }
    })
  }, [])

  useEffect(() => {
    setEditNotes(false)
    setNotesDraft('')
    setDetailTagInput('')
    setActiveTab(selected?.description ? 'description' : 'notes')
  }, [selected?.id])

  const normalizeTag = (tag) => tag.trim().toLowerCase().replace(/\s+/g, '-')
  const allTags = [...new Set(problems.flatMap(p => p.tags || []))].sort()

  const filtered = problems.filter(p => {
    const s = search.toLowerCase()
    const tags = p.tags || []
    return (
      (!search || p.title.toLowerCase().includes(s) || tags.some(t => t.toLowerCase().includes(s))) &&
      (filterDiff === 'All' || p.difficulty === filterDiff) &&
      (filterStatus === 'All' || p.status === filterStatus) &&
      (filterTag === 'All' || tags.includes(filterTag))
    )
  })

  const stats = {
    total: problems.length,
    done: problems.filter(p => p.status === 'done').length,
  }
  const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0

  const addTag = () => {
    const tag = normalizeTag(tagInput)
    if (tag && !form.tags.includes(tag)) {
      setForm(f => ({ ...f, tags: [...f.tags, tag] }))
      setTagInput('')
    }
  }

  const updateProblemTags = async (id, tags) => {
    try {
      const p = await api.updateLeetcode(id, { tags })
      setProblems(prev => prev.map(x => x.id === id ? p : x))
      if (selected?.id === id) setSelected(p)
      return p
    } catch {
      toast.error('Failed to update tags')
      return null
    }
  }

  const addTagToSelected = async () => {
    if (!selected) return
    const tag = normalizeTag(detailTagInput)
    if (!tag) return
    const current = selected.tags || []
    if (current.includes(tag)) { toast.warning('Tag already exists'); return }
    const updated = await updateProblemTags(selected.id, [...current, tag])
    if (updated) { setDetailTagInput(''); toast.success(`Added tag "${tag}"`) }
  }

  const removeTagFromSelected = async (tag) => {
    if (!selected) return
    await updateProblemTags(selected.id, (selected.tags || []).filter(t => t !== tag))
  }

  const handleUrlInput = async (v) => {
    const lcUrlMatch = v.match(/leetcode\.com\/problems\/([^/?]+)/)
    if (lcUrlMatch) {
      const slug = lcUrlMatch[1]
      const titleFromSlug = slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
      setForm(f => ({ ...f, url: v, title: titleFromSlug }))
      setFetching(true)
      try {
        const meta = await api.fetchLCMeta(v)
        setForm(f => ({
          ...f,
          url: meta.url || v,
          title: meta.title,
          difficulty: meta.difficulty,
          tags: [...new Set([...(f.tags || []), ...(meta.tags?.slice(0, 5).map(normalizeTag) || [])])],
          description: meta.description || '',
        }))
        toast.success(`Fetched: ${meta.title} (${meta.difficulty})`)
      } catch { /* keep slug title */ }
      finally { setFetching(false) }
    } else {
      setForm(f => ({ ...f, title: v }))
    }
  }

  const searchAndFetchProblem = async () => {
    let query = form.url || form.title
    if (!query.trim()) return
    let url = query
    let slug = query
    if (!query.startsWith('http')) {
      slug = query.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
      url = `https://leetcode.com/problems/${slug}`
    } else {
      const match = query.match(/leetcode\.com\/problems\/([^/?]+)/)
      if (match) slug = match[1]
    }
    const formattedTitle = slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    setForm(f => ({ ...f, url, title: formattedTitle }))
    setFetching(true)
    try {
      const meta = await api.fetchLCMeta(url)
      setForm(f => ({
        ...f,
        url: meta.url || url,
        title: meta.title || formattedTitle,
        difficulty: meta.difficulty || 'Medium',
        tags: meta.tags?.slice(0, 5).map(normalizeTag) || [],
        description: meta.description || '',
      }))
      toast.success(`Found: ${meta.title} (${meta.difficulty})`)
    } catch {
      toast.warning('Could not auto-fetch metadata from LeetCode.')
    } finally { setFetching(false) }
  }

  const createProblem = async () => {
    if (!form.title.trim()) return
    try {
      const p = await api.createLeetcode(form)
      setProblems(prev => [p, ...prev])
      setForm({ title: '', url: '', difficulty: 'Medium', status: 'todo', tags: [], notes: '', description: '' })
      setTagInput('')
      setShowForm(false)
      setSelected(p)
      setView('detail')
      toast.success(`"${p.title}" added`)
    } catch { toast.error('Failed to add problem') }
  }

  const updateStatus = async (id, status) => {
    try {
      const p = await api.updateLeetcode(id, { status })
      setProblems(prev => prev.map(x => x.id === id ? p : x))
      if (selected?.id === id) setSelected(p)
      if (status === 'done') {
        window.dispatchEvent(new CustomEvent('study-activity', { detail: { type: 'leetcode_done' } }))
      }
    } catch { toast.error('Failed to update status') }
  }

  const toggleStatus = (problem) => {
    const next = STATUS_MAP[problem.status]?.next || 'todo'
    updateStatus(problem.id, next)
  }

  const saveNotes = async (content) => {
    try {
      const p = await api.updateLeetcode(selected.id, { notes: content })
      setProblems(prev => prev.map(x => x.id === p.id ? p : x))
      setSelected(p)
      setEditNotes(false)
      toast.success('Notes saved')
    } catch { toast.error('Failed to save notes') }
  }

  const startEditing = () => {
    setNotesDraft(selected.notes || '')
    setEditNotes(true)
    setTimeout(() => document.getElementById('leetcode-notes-textarea')?.focus(), 50)
  }

  const deleteProblem = async (id, title) => {
    try {
      await api.deleteLeetcode(id)
      setProblems(prev => prev.filter(x => x.id !== id))
      if (selected?.id === id) { setSelected(null); setView('list') }
      toast.success(`"${title}" removed`)
    } catch { toast.error('Failed to delete') }
  }

  const openProblem = (p) => { setSelected(p); setView('detail') }

  // ── DETAIL VIEW ────────────────────────────────────────────────────────────
  if (view === 'detail' && selected) {
    return (
      <div className="bc-premium">
        <div className="px-5 md:px-6 py-4 border-b border-[var(--lc-border)] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setView('list')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-[var(--lc-border-strong)] bg-[var(--lc-overlay)] text-[var(--lc-text-secondary)] hover:text-[var(--lc-text)] hover:bg-[var(--lc-overlay-hover)] cursor-pointer transition-colors"
          >
            <ChevronLeft size={14} /> Back to list
          </button>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--lc-text-faint)]">Problem workspace</span>
        </div>

        <div className="p-5 md:p-6 border-b border-[var(--lc-border)]">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap mb-3">
                <DifficultyBadge difficulty={selected.difficulty} />
                {selected.url && (
                  <a href={selected.url} target="_blank" rel="noopener noreferrer"
                     className="flex items-center gap-1 text-[11px] text-[var(--lc-indigo-light)] font-semibold hover:underline">
                    <ExternalLink size={12} /> Open in LeetCode
                  </a>
                )}
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-[var(--lc-text)] font-heading">{selected.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => deleteProblem(selected.id, selected.title)}
              className="flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-semibold rounded-lg text-[var(--lc-text-muted)] hover:text-[var(--lc-rose)] hover:bg-[var(--lc-danger-hover-bg)] border-none cursor-pointer transition-colors"
            >
              <Trash2 size={12} /> Delete
            </button>
          </div>

          <div className="flex gap-1.5 mt-4 lc-segment w-fit">
            {Object.entries(STATUS_MAP).map(([s, { label, icon: Icon }]) => (
              <button
                key={s}
                type="button"
                onClick={() => updateStatus(selected.id, s)}
                className={`lc-segment-btn flex items-center gap-1.5 !px-3.5 !py-2 ${selected.status === s ? 'active' : ''} ${selected.status === s && s === 'done' ? 'status-done' : ''}`}
              >
                <Icon size={12} /> {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={fetching}
            onClick={async () => {
              const filename = `${selected.title}.cpp`
              setFetching(true)
              try {
                const r = await api.get('/code/files')
                const filesList = await r.json()
                const exists = Array.isArray(filesList) && filesList.find(f => f.name.toLowerCase() === filename.toLowerCase())
                if (!exists) {
                  const template = `// Solution for ${selected.title}\n// Link: ${selected.url || ''}\n\n#include <bits/stdc++.h>\nusing namespace std;\n\nclass Solution {\npublic:\n    \n};\n`
                  await api.post('/code/files', { name: filename, language: 'cpp', content: template, category: 'LeetCode' })
                }
                localStorage.setItem('code_editor_pending_file_name', filename)
                if (typeof setActive === 'function') setActive('editor')
              } catch { toast.error('Failed to open editor') }
              finally { setFetching(false) }
            }}
            className="lc-btn-primary mt-4 text-[10px]"
          >
            {fetching ? <Loader size={11} className="animate-spin" /> : <Code2 size={11} />}
            Code Solution (.cpp)
          </button>
        </div>

        <div className="px-5 md:px-6 py-3 border-b border-[var(--lc-border)]">
          <div className="flex flex-wrap gap-1.5 items-center mb-2.5">
            <Tag size={11} className="text-[var(--lc-text-faint)] shrink-0" />
            {(selected.tags || []).length > 0 ? selected.tags.map(t => (
              <button key={t} type="button" onClick={() => removeTagFromSelected(t)}
                className="lc-tag active flex items-center gap-1">
                #{t} <X size={9} />
              </button>
            )) : (
              <span className="text-[10px] text-[var(--lc-text-faint)]">No tags yet</span>
            )}
          </div>
          <div className="flex gap-2 max-w-md">
            <input className="lc-search !pl-3 flex-1 text-xs" placeholder="Add tag — deque, bfs, dp"
              value={detailTagInput} onChange={e => setDetailTagInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTagToSelected() } }} />
            <button type="button" onClick={addTagToSelected}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--lc-border-strong)] bg-[var(--lc-overlay)] text-[var(--lc-text-secondary)] hover:text-[var(--lc-text)] cursor-pointer shrink-0">
              Add
            </button>
          </div>
        </div>

        <div className="px-5 md:px-6 py-2 border-b border-[var(--lc-border)]">
          <div className="lc-segment w-fit">
            {[
              ['description', 'Description', BookOpen],
              ['notes', 'Approach & Notes', Edit3],
            ].map(([tab, label, Icon]) => (
              <button key={tab} type="button" onClick={() => setActiveTab(tab)}
                className={`lc-segment-btn flex items-center gap-1.5 !px-3.5 ${activeTab === tab ? 'active' : ''}`}>
                <Icon size={12} /> {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 md:p-6 min-h-[320px]">
          {activeTab === 'description' ? (
            selected.description ? (
              <div className="leetcode-description text-sm leading-relaxed text-[var(--lc-text-secondary)]"
                dangerouslySetInnerHTML={{ __html: selected.description }} />
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                <BookOpen size={28} className="text-[var(--lc-text-faint)]" />
                <p className="text-sm font-semibold text-[var(--lc-text-secondary)]">No description available</p>
                {selected.url && (
                  <button type="button" disabled={fetching}
                    onClick={async () => {
                      setFetching(true)
                      try {
                        const meta = await api.fetchLCMeta(selected.url)
                        const mergedTags = [...new Set([...(selected.tags || []), ...(meta.tags || []).map(normalizeTag)])]
                        const updated = await api.updateLeetcode(selected.id, { description: meta.description, difficulty: meta.difficulty, tags: mergedTags })
                        setProblems(prev => prev.map(x => x.id === selected.id ? updated : x))
                        setSelected(updated)
                        toast.success('Synced metadata!')
                      } catch { toast.error('Failed to sync') }
                      finally { setFetching(false) }
                    }}
                    className="lc-btn-primary text-xs">
                    {fetching ? <Loader size={12} className="animate-spin" /> : <RotateCcw size={12} />}
                    Sync Metadata
                  </button>
                )}
              </div>
            )
          ) : (
            <div className="flex flex-col min-h-[300px]">
              <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lc-text-faint)]">Approach & Analysis</p>
                  {dryRunLoading && (
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-[var(--lc-indigo-light)]">
                      <Loader size={11} className="animate-spin" /> Generating dry run…
                    </span>
                  )}
                </div>
                <div className="flex gap-1.5">
                  {editNotes ? (
                    <>
                      <button type="button" onClick={() => setEditNotes(false)}
                        className="px-3 py-1.5 text-[10px] font-semibold rounded-lg border border-[var(--lc-border-strong)] text-[var(--lc-text-secondary)] hover:text-[var(--lc-text)] cursor-pointer">
                        Cancel
                      </button>
                      <button type="button" onClick={() => saveNotes(notesDraft)} className="lc-btn-primary !py-1.5 !px-3 text-[10px]">
                        <Check size={11} /> Save
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={startEditing}
                      className="px-3 py-1.5 text-[10px] font-semibold rounded-lg border border-[var(--lc-border-strong)] bg-[var(--lc-overlay)] text-[var(--lc-text-secondary)] hover:text-[var(--lc-text)] cursor-pointer flex items-center gap-1">
                      <Edit3 size={10} /> Edit
                    </button>
                  )}
                </div>
              </div>
              {editNotes ? (
                <div className="relative flex-1">
                  <textarea id="leetcode-notes-textarea"
                    className="w-full min-h-[300px] resize-none font-mono text-xs leading-relaxed p-4 rounded-xl border border-[var(--lc-border-strong)] bg-[var(--lc-surface)] text-[var(--lc-text)] outline-none focus:border-[var(--lc-search-focus)] focus:shadow-[0_0_0_3px_var(--lc-search-focus-ring)]"
                    placeholder="Approach, complexity, patterns… (Markdown supported)"
                    value={notesDraft} onChange={e => setNotesDraft(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) saveNotes(notesDraft) }} />
                  <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 text-[9px] text-[var(--lc-text-faint)] pointer-events-none bg-[var(--lc-elevated)] border border-[var(--lc-border)] px-2 py-0.5 rounded">
                    <CornerDownLeft size={8} /> Ctrl+Enter
                  </div>
                </div>
              ) : (
                <div onClick={startEditing}
                  className="leetcode-md-preview flex-1 overflow-y-auto p-5 rounded-xl border border-[var(--lc-border)] bg-[var(--lc-surface)] hover:border-[var(--lc-border-strong)] transition-all cursor-text min-h-[300px] text-[var(--lc-text-secondary)]">
                  {dryRunLoading && !selected.notes?.includes('<!-- dry-run:auto -->') ? (
                    <div className="h-full flex flex-col justify-center items-center gap-3 text-center py-12">
                      <Sparkles size={24} className="text-[var(--lc-indigo-light)] animate-pulse" />
                      <p className="text-sm font-semibold text-[var(--lc-text-secondary)]">AI dry run in progress…</p>
                      <p className="text-xs text-[var(--lc-text-muted)] max-w-sm">Tracing your code step-by-step with all variable values. This will appear here automatically.</p>
                    </div>
                  ) : selected.notes ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{selected.notes.replace(/<!--\s*dry-run:auto\s*-->|<!--\s*\/dry-run:auto\s*-->/g, '')}</ReactMarkdown>
                  ) : (
                    <div className="h-full flex flex-col justify-center items-center gap-2 text-[var(--lc-text-faint)] text-center py-12">
                      <Edit3 size={22} />
                      <p className="text-xs font-semibold text-[var(--lc-text-muted)]">No notes yet — click to write</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  // ── LIST VIEW ──────────────────────────────────────────────────────────────
  return (
    <div className="bc-premium">
      <PremiumStatsHeader stats={stats} pct={pct} />

      <FilterBar
        search={search}
        setSearch={setSearch}
        filterDiff={filterDiff}
        setFilterDiff={setFilterDiff}
        filterStatus={filterStatus}
        setFilterStatus={setFilterStatus}
        onAdd={() => setShowForm(v => !v)}
      />

      <TagFilterRow allTags={allTags} filterTag={filterTag} setFilterTag={setFilterTag} />

      <AddProblemForm
        form={form}
        setForm={setForm}
        tagInput={tagInput}
        setTagInput={setTagInput}
        fetching={fetching}
        showForm={showForm}
        setShowForm={setShowForm}
        onUrlInput={handleUrlInput}
        onSearchFetch={searchAndFetchProblem}
        onAddTag={addTag}
        onCreate={createProblem}
      />

      <div className="p-5 md:p-6 flex flex-col gap-2.5">
        {filtered.length === 0 ? (
          <div className="text-center py-16 rounded-2xl border border-dashed border-[var(--lc-border-strong)] text-sm text-[var(--lc-text-muted)]">
            No problems matched your filters
          </div>
        ) : (
          filtered.map(p => (
            <ProblemRow
              key={p.id}
              problem={p}
              onOpen={openProblem}
              onToggleStatus={toggleStatus}
              onDelete={deleteProblem}
            />
          ))
        )}
      </div>
    </div>
  )
}