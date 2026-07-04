import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { consumeSearchJump } from '../hooks/useSearchJump'
import { useToast } from '../components/Toast'
import {
  Plus, ExternalLink, Trash2, Search, Tag, X, CheckCircle, Clock, Circle,
  Code2, Loader, BookOpen, Edit3, Check,
  RotateCcw, ChevronLeft, Sparkles, Highlighter, MessageSquarePlus,
} from 'lucide-react'
import LeetCodeEditorModal from '../components/LeetCodeEditorModal'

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

function matchesProblemSearch(problem, search) {
  if (!search) return true
  const s = search.trim().toLowerCase()
  const tags = problem.tags || []
  const numMatch = s.match(/^#?(\d+)$/)
  if (numMatch) {
    const n = parseInt(numMatch[1], 10)
    return problem.problem_number != null && problem.problem_number === n
  }
  return (
    problem.title.toLowerCase().includes(s) ||
    tags.some(t => t.toLowerCase().includes(s))
  )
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
              placeholder="Search by #, title, or tags…"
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
          {problem.problem_number != null && (
            <span className="text-[var(--lc-text-muted)] font-mono font-medium mr-1.5">#{problem.problem_number}</span>
          )}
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
                placeholder="URL, #number, or title…"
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
  const [form, setForm] = useState({ title: '', url: '', difficulty: 'Medium', status: 'todo', tags: [], notes: '', description: '', problem_number: null })
  const [tagInput, setTagInput] = useState('')
  const [detailTagInput, setDetailTagInput] = useState('')
  const [search, setSearch] = useState('')
  const [filterDiff, setFilterDiff] = useState('All')
  const [filterStatus, setFilterStatus] = useState('All')
  const [filterTag, setFilterTag] = useState('All')
  const [selected, setSelected] = useState(null)
  const [fetching, setFetching] = useState(false)
  const [view, setView] = useState('list')
  const [activeTab, setActiveTab] = useState('description')
  const [dryRunLoading, setDryRunLoading] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)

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
        setEditorOpen(true)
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
    setDetailTagInput('')
    setEditorOpen(false)
    setActiveTab(selected?.description ? 'description' : 'notes')
  }, [selected?.id])

  const normalizeTag = (tag) => tag.trim().toLowerCase().replace(/\s+/g, '-')
  const allTags = [...new Set(problems.flatMap(p => p.tags || []))].sort()

  const filtered = problems.filter(p => {
    const tags = p.tags || []
    return (
      matchesProblemSearch(p, search) &&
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

  const applyFetchedMeta = (meta, prevForm) => ({
    ...prevForm,
    url: meta.url || prevForm.url,
    title: meta.title || prevForm.title,
    difficulty: meta.difficulty || prevForm.difficulty,
    tags: [...new Set([...(prevForm.tags || []), ...(meta.tags?.slice(0, 5).map(normalizeTag) || [])])],
    description: meta.description || '',
    problem_number: meta.problem_number ?? prevForm.problem_number ?? null,
  })

  const handleUrlInput = async (v) => {
    const trimmed = v.trim()
    const lcUrlMatch = trimmed.match(/leetcode\.com\/problems\/([^/?]+)/)
    const numMatch = trimmed.match(/^#?(\d+)$/)
    if (lcUrlMatch || numMatch) {
      const slug = lcUrlMatch?.[1]
      const titleFromSlug = slug
        ? slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
        : `Problem #${numMatch[1]}`
      setForm(f => ({ ...f, url: lcUrlMatch ? trimmed : '', title: titleFromSlug }))
      setFetching(true)
      try {
        const meta = await api.fetchLCMeta(trimmed)
        setForm(f => applyFetchedMeta(meta, f))
        toast.success(`Fetched: ${meta.title} (${meta.difficulty})`)
      } catch { /* keep placeholder title */ }
      finally { setFetching(false) }
    } else {
      setForm(f => ({ ...f, title: v, url: '' }))
    }
  }

  const searchAndFetchProblem = async () => {
    const query = (form.url || form.title).trim()
    if (!query) return
    const numMatch = query.match(/^#?(\d+)$/)
    let url = query
    let slug = query
    if (numMatch) {
      url = query
    } else if (!query.startsWith('http')) {
      slug = query.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
      url = `https://leetcode.com/problems/${slug}`
    } else {
      const match = query.match(/leetcode\.com\/problems\/([^/?]+)/)
      if (match) slug = match[1]
    }
    const formattedTitle = numMatch
      ? `Problem #${numMatch[1]}`
      : slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    setForm(f => ({ ...f, url: numMatch ? '' : url, title: formattedTitle }))
    setFetching(true)
    try {
      const meta = await api.fetchLCMeta(numMatch ? query : url)
      setForm(f => applyFetchedMeta(meta, f))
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
      setForm({ title: '', url: '', difficulty: 'Medium', status: 'todo', tags: [], notes: '', description: '', problem_number: null })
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

  const handleEditorSaved = (updated) => {
    setProblems(prev => prev.map(x => x.id === updated.id ? updated : x))
    setSelected(updated)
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
              <h2 className="text-2xl font-bold tracking-tight text-[var(--lc-text)] font-heading">
                {selected.problem_number != null && (
                  <span className="text-[var(--lc-text-muted)] font-mono font-semibold mr-2">#{selected.problem_number}</span>
                )}
                {selected.title}
              </h2>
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
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab)
                  if (tab === 'notes') setEditorOpen(true)
                }}
                className={`lc-segment-btn flex items-center gap-1.5 !px-3.5 ${activeTab === tab ? 'active' : ''}`}
              >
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
                        const updated = await api.updateLeetcode(selected.id, {
                          description: meta.description,
                          difficulty: meta.difficulty,
                          tags: mergedTags,
                          problem_number: meta.problem_number ?? selected.problem_number,
                        })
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
            <div className="flex flex-col items-center justify-center gap-5 py-16 text-center min-h-[320px]">
              <div className="w-14 h-14 rounded-2xl bg-[var(--lc-indigo)]/10 border border-[var(--lc-indigo)]/20 flex items-center justify-center">
                <Code2 size={26} className="text-[var(--lc-indigo-light)]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--lc-text)] mb-1">Solution workspace</p>
                <p className="text-xs text-[var(--lc-text-muted)] max-w-sm mx-auto leading-relaxed">
                  Code on the left, notes on the right — highlight what you learn without duplicating code in the panel.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] text-[var(--lc-text-faint)]">
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--lc-border)]">
                  <Highlighter size={11} /> Highlight & learn
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--lc-border)]">
                  <MessageSquarePlus size={11} /> Line notes
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--lc-border)]">
                  <Sparkles size={11} /> AI dry run
                </span>
              </div>
              {dryRunLoading && (
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--lc-indigo-light)]">
                  <Loader size={13} className="animate-spin" /> Dry run generating…
                </span>
              )}
              <button type="button" onClick={() => setEditorOpen(true)} className="lc-btn-primary px-5 py-2.5">
                <Edit3 size={13} /> Open Workspace
              </button>
            </div>
          )}
        </div>

        {editorOpen && (
          <LeetCodeEditorModal
            problem={selected}
            dryRunLoading={dryRunLoading}
            onClose={() => setEditorOpen(false)}
            onSaved={handleEditorSaved}
          />
        )}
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