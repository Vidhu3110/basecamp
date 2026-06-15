import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { 
  Plus, ExternalLink, Trash2, Search, Tag, X, CheckCircle, Clock, Circle, 
  Code2, Loader, Sparkles, BookOpen, Edit3, Check, CornerDownLeft, 
  Folder, FolderOpen, ChevronDown, ChevronRight, Bot, RotateCcw 
} from 'lucide-react'
import { Card, Button, Input, Badge, AnimatedNumber, EmptyState } from '../components/shared'

const DIFF_COLORS = { Easy: '#10b981', Medium: '#f59e0b', Hard: '#ef4444' }
const DIFF_STYLE = {
  Easy: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20',
  Medium: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20',
  Hard: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
}
const STATUS_MAP = {
  todo:        { label: 'To Do',       icon: Circle,      color: 'var(--text-muted)' },
  in_progress: { label: 'In Progress', icon: Clock,       color: 'var(--accent)' },
  done:        { label: 'Done',        icon: CheckCircle, color: 'var(--accent-3)' }
}

export default function LeetCodePage() {
  const toast = useToast()
  const [problems, setProblems] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ title: '', url: '', difficulty: 'Medium', status: 'todo', tags: [], notes: '' })
  const [tagInput, setTagInput] = useState('')
  const [search, setSearch] = useState('')
  const [filterDiff, setFilterDiff] = useState('All')
  const [filterStatus, setFilterStatus] = useState('All')
  const [selected, setSelected] = useState(null)
  const [editNotes, setEditNotes] = useState(false)
  const [notesDraft, setNotesDraft] = useState('')
  const [fetching, setFetching] = useState(false)
  const [organizing, setOrganizing] = useState(false)
  const [expandedTags, setExpandedTags] = useState({})
  
  // Tab workspace states
  const [activeTab, setActiveTab] = useState('notes')
  const [coachSubmissions, setCoachSubmissions] = useState({})
  const [coachBusy, setCoachBusy] = useState(false)

  useEffect(() => { 
    api.getLeetcode().then(setProblems) 
  }, [])

  useEffect(() => {
    setEditNotes(false)
    setNotesDraft('')
    setActiveTab('notes')
  }, [selected?.id])

  const getCoachData = (id) => coachSubmissions[id] || { code: '', review: '' }
  const setCoachData = (id, data) => setCoachSubmissions(prev => ({
    ...prev,
    [id]: { ...(prev[id] || { code: '', review: '' }), ...data }
  }))

  const toggleTag = (tagName) => {
    setExpandedTags(prev => ({
      ...prev,
      [tagName]: prev[tagName] === false ? true : false
    }))
  }

  const filtered = problems.filter(p => {
    const s = search.toLowerCase()
    return (
      (!search || p.title.toLowerCase().includes(s) || p.tags.some(t => t.toLowerCase().includes(s))) &&
      (filterDiff === 'All' || p.difficulty === filterDiff) &&
      (filterStatus === 'All' || p.status === filterStatus)
    )
  })

  // Group filtered problems by primary tag
  const groupedProblems = filtered.reduce((acc, p) => {
    const primaryTag = p.tags && p.tags.length > 0 ? p.tags[0] : 'Unassigned'
    if (!acc[primaryTag]) acc[primaryTag] = []
    acc[primaryTag].push(p)
    return acc
  }, {})

  // Sort groups alphabetically, placing 'Unassigned' at the bottom
  const sortedTags = Object.keys(groupedProblems).sort((a, b) => {
    if (a === 'Unassigned') return 1
    if (b === 'Unassigned') return -1
    return a.localeCompare(b)
  })

  const stats = {
    total: problems.length,
    done: problems.filter(p => p.status === 'done').length,
    easy: problems.filter(p => p.difficulty === 'Easy').length,
    easyDone: problems.filter(p => p.difficulty === 'Easy' && p.status === 'done').length,
    medium: problems.filter(p => p.difficulty === 'Medium').length,
    mediumDone: problems.filter(p => p.difficulty === 'Medium' && p.status === 'done').length,
    hard: problems.filter(p => p.difficulty === 'Hard').length,
    hardDone: problems.filter(p => p.difficulty === 'Hard' && p.status === 'done').length,
  }

  const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0

  const addTag = () => {
    if (tagInput.trim() && !form.tags.includes(tagInput.trim())) {
      setForm(f => ({...f, tags: [...f.tags, tagInput.trim()]}))
      setTagInput('')
    }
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
          url: v,
          title: meta.title,
          difficulty: meta.difficulty,
          tags: meta.tags?.slice(0, 5) || f.tags,
        }))
        toast.success(`Fetched: ${meta.title} (${meta.difficulty})`)
      } catch {
        // silently keep slug title
      } finally {
        setFetching(false)
      }
    } else {
      setForm(f => ({ ...f, title: v }))
    }
  }

  const handleOrganize = async () => {
    setOrganizing(true)
    try {
      await api.autoOrganizeLeetcode()
      const updated = await api.getLeetcode()
      setProblems(updated)
      if (selected) {
        const u = updated.find(x => x.id === selected.id)
        if (u) setSelected(u)
      }
      toast.success('AI organized problem tags ✨')
    } catch {
      toast.error('Failed to organize tags')
    } finally {
      setOrganizing(false)
    }
  }

  const createProblem = async () => {
    if (!form.title.trim()) return
    try {
      const p = await api.createLeetcode(form)
      setProblems(prev => [p, ...prev])
      setForm({ title: '', url: '', difficulty: 'Medium', status: 'todo', tags: [], notes: '' })
      setTagInput('')
      setShowForm(false)
      setSelected(p)
      toast.success(`"${p.title}" added`)
    } catch { 
      toast.error('Failed to add problem') 
    }
  }

  const updateStatus = async (id, status) => {
    try {
      const p = await api.updateLeetcode(id, { status })
      setProblems(prev => prev.map(x => x.id === id ? p : x))
      if (selected?.id === id) setSelected(p)
      toast.success(`Marked ${status.replace('_', ' ')}`)
      if (status === 'done') {
        window.dispatchEvent(new CustomEvent('study-activity', { detail: { type: 'leetcode_done' } }))
      }
    } catch { 
      toast.error('Failed to update status') 
    }
  }

  const saveNotes = async (content) => {
    try {
      const p = await api.updateLeetcode(selected.id, { notes: content })
      setProblems(prev => prev.map(x => x.id === p.id ? p : x))
      setSelected(p)
      setEditNotes(false)
      toast.success('Notes saved')
    } catch { 
      toast.error('Failed to save notes') 
    }
  }

  const cancelNotes = () => {
    setEditNotes(false)
  }

  const startEditing = () => {
    setNotesDraft(selected.notes || '')
    setEditNotes(true)
    setTimeout(() => {
      const ta = document.getElementById('leetcode-notes-textarea')
      if (ta) ta.focus()
    }, 50)
  }

  const deleteProblem = async (id, title) => {
    try {
      await api.deleteLeetcode(id)
      setProblems(prev => prev.filter(x => x.id !== id))
      if (selected?.id === id) setSelected(null)
      toast.success(`"${title}" removed`)
    } catch { 
      toast.error('Failed to delete') 
    }
  }

  const runReview = async () => {
    const activeData = getCoachData(selected.id)
    if (!activeData.code.trim()) {
      toast.warning('Paste your solution code first')
      return
    }
    setCoachBusy(true)
    try {
      const res = await api.reviewLeetcode(selected.id, activeData.code)
      setCoachData(selected.id, { review: res.review })
      if (res.patterns_touched?.length) {
        toast.info(`Patterns refreshed: ${res.patterns_touched.join(', ')}`)
      }
      toast.success('AI Coach review complete!')
    } catch (e) {
      toast.error(e.message || 'Review failed')
    } finally {
      setCoachBusy(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-content flex-col gap-6 pb-6">
      
      {/* Page Header */}
      <div className="relative border-b border-[var(--border)]/30 pb-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-amber-500/10 text-amber-500 shrink-0 shadow-sm border border-amber-500/20">
              <Code2 size={18} />
            </div>
            <div>
              <h1 className="font-heading text-xl font-bold text-[var(--text)] tracking-tight flex items-center gap-2">
                LeetCode Explorer
              </h1>
              <p className="text-[var(--text-secondary)] text-xs mt-0.5">Track DSA problem patterns and document optimal solutions</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-sm font-bold text-[var(--text)] font-mono">{stats.done}/{stats.total}</span>
              <span className="text-[10px] text-[var(--text-muted)] block font-semibold uppercase tracking-wider">Solved</span>
            </div>
            <div className="h-7 w-px bg-[var(--border)]/30" />
            <div className="text-right">
              <span className="text-sm font-bold text-[var(--accent-3)] font-mono">{pct}%</span>
              <span className="text-[10px] text-[var(--text-muted)] block font-semibold uppercase tracking-wider">Success</span>
            </div>
          </div>
        </div>
        {/* Sleek thin progress indicator */}
        <div className="absolute bottom-0 left-0 w-full h-[2px] bg-[var(--border)]/10 rounded-full overflow-hidden">
          <div 
            className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-500 ease-out" 
            style={{ width: `${pct}%` }} 
          />
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">

        {/* LEFT COLUMN: Problem Explorer & Controls */}
        <div className="flex flex-col gap-4">
          
          {/* Action Row */}
          <div className="flex gap-2 items-center">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input 
                className="pl-9 w-full text-xs" 
                placeholder="Search problems or tags..." 
                value={search} 
                onChange={e => setSearch(e.target.value)} 
              />
            </div>
            <Button 
              onClick={() => setShowForm(v => !v)} 
              className="p-0 w-9 h-9 flex items-center justify-center shrink-0"
              title="Add LeetCode problem"
            >
              <Plus size={15} />
            </Button>
            <Button 
              variant="secondary" 
              className="w-9 h-9 p-0 flex items-center justify-center shrink-0" 
              onClick={handleOrganize}
              disabled={organizing || problems.length === 0}
              title="Auto-tag problems with AI"
            >
              {organizing ? <Loader size={13} className="animate-spin" /> : <Sparkles size={13} />}
            </Button>
          </div>

          {/* Quick Filters */}
          <Card hoverable={false} className="p-3.5 flex flex-col gap-2.5 border border-[var(--border)] bg-[var(--surface)]">
            <div className="flex gap-2 items-center text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              <span className="w-12 text-[9px]">Difficulty:</span>
              <div className="flex gap-1 flex-wrap">
                {['All', 'Easy', 'Medium', 'Hard'].map(d => (
                  <button 
                    key={d} 
                    onClick={() => setFilterDiff(d)}
                    className={`text-[9px] px-2 py-0.5 rounded-full border transition-all cursor-pointer font-bold
                      ${filterDiff === d 
                        ? 'border-[var(--accent)] bg-[var(--accent-light)] text-[var(--accent)]' 
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'}`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2 items-center text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              <span className="w-12 text-[9px]">Status:</span>
              <div className="flex gap-1 flex-wrap">
                {['All', 'todo', 'in_progress', 'done'].map(s => (
                  <button 
                    key={s} 
                    onClick={() => setFilterStatus(s)}
                    className={`text-[9px] px-2 py-0.5 rounded-full border transition-all cursor-pointer font-bold capitalize
                      ${filterStatus === s 
                        ? 'border-[var(--accent)] bg-[var(--accent-light)] text-[var(--accent)]' 
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'}`}
                  >
                    {s === 'in_progress' ? 'Active' : s === 'todo' ? 'To Do' : s}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {/* Add Problem Form Overlay */}
          {showForm && (
            <Card hoverable={false} className="p-4 flex flex-col gap-3 scale-in border-[var(--accent)]/20 bg-[var(--accent-light)]/5">
              <div className="flex justify-between items-center pb-2 border-b border-[var(--border)]/40">
                <p className="text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">Add LeetCode Problem</p>
                <button onClick={() => setShowForm(false)} className="p-1 bg-transparent border-none text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer">
                  <X size={14} />
                </button>
              </div>
              <div className="flex flex-col gap-3">
                <div className="relative">
                  <Input 
                    className="text-xs pr-8 w-full" 
                    placeholder="Paste LeetCode URL or enter title..."
                    value={form.url || form.title}
                    onChange={e => handleUrlInput(e.target.value)} 
                    autoFocus 
                  />
                  {fetching && (
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                      <Loader size={14} className="text-[var(--accent)] animate-spin" />
                    </div>
                  )}
                </div>
                {form.url && (
                  <Input 
                    className="text-xs w-full" 
                    placeholder="Problem Title"
                    value={form.title} 
                    onChange={e => setForm(f => ({...f, title: e.target.value}))} 
                  />
                )}
                <div className="grid grid-cols-2 gap-2">
                  <select 
                    className="input text-xs py-1.5 px-2 bg-[var(--glass)] text-[var(--text)] border-[var(--border)] outline-none focus:border-[var(--accent)]" 
                    value={form.difficulty}
                    onChange={e => setForm(f => ({...f, difficulty: e.target.value}))}
                  >
                    {['Easy', 'Medium', 'Hard'].map(d => <option key={d}>{d}</option>)}
                  </select>
                  <select 
                    className="input text-xs py-1.5 px-2 bg-[var(--glass)] text-[var(--text)] border-[var(--border)] outline-none focus:border-[var(--accent)]" 
                    value={form.status}
                    onChange={e => setForm(f => ({...f, status: e.target.value}))}
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                </div>
                <div>
                  <Input 
                    className="text-xs w-full" 
                    placeholder="Add custom tag (Press Enter)" 
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && addTag()} 
                  />
                </div>
                {form.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {form.tags.map(t => (
                      <Badge 
                        key={t} 
                        className="cursor-pointer normal-case"
                        onClick={() => setForm(f => ({...f, tags: f.tags.filter(x => x !== t)}))}
                      >
                        #{t} <X size={9} className="ml-1" />
                      </Badge>
                    ))}
                  </div>
                )}
                <Button className="w-full justify-center text-xs py-2 font-bold" onClick={createProblem}>
                  Create Problem Entry
                </Button>
              </div>
            </Card>
          )}

          {/* Problem Tree Explorer */}
          <div className="flex flex-col gap-2 max-h-[460px] overflow-y-auto pr-1">
            {filtered.length === 0 && (
              <div className="text-center py-10 text-xs text-[var(--text-muted)] opacity-60 border border-dashed border-[var(--border)] rounded-2xl bg-[var(--glass)]">
                No problems matched filters
              </div>
            )}
            {sortedTags.map(cat => {
              const problemsInGroup = groupedProblems[cat]
              const isExpanded = expandedTags[cat] !== false
              return (
                <div key={cat} className="flex flex-col gap-1">
                  
                  {/* Category Directory Header */}
                  <div 
                    onClick={() => toggleTag(cat)}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)]/60 cursor-pointer hover:bg-[var(--glass-hover)] hover:border-[var(--border-strong)] transition-all duration-200 select-none shadow-sm hover:shadow"
                  >
                    <div className="flex items-center gap-2">
                      {isExpanded ? <FolderOpen size={14} className="text-amber-500" /> : <Folder size={14} className="text-[var(--text-muted)]" />}
                      <span className="text-xs font-bold text-[var(--text-secondary)]">{cat}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-[var(--glass-hover)] border border-[var(--border)] text-[var(--text-muted)] font-mono">
                        {problemsInGroup.length}
                      </span>
                      {isExpanded ? <ChevronDown size={12} className="text-[var(--text-muted)]" /> : <ChevronRight size={12} className="text-[var(--text-muted)]" />}
                    </div>
                  </div>

                  {/* Problem Directory Leaves */}
                  {isExpanded && (
                    <div className="flex flex-col gap-1.5 pl-3 border-l border-dashed border-[var(--border)]/30 ml-4.5 mt-1 mb-2">
                      {problemsInGroup.map(p => {
                        const S = STATUS_MAP[p.status] || STATUS_MAP.todo
                        const Icon = S.icon
                        const isSelected = selected?.id === p.id
                        return (
                          <div 
                            key={p.id} 
                            onClick={() => setSelected(p)}
                            className={`group relative flex flex-col gap-1.5 p-2.5 rounded-xl cursor-pointer border-l-2 border-y border-r transition-all duration-200
                              ${isSelected 
                                ? 'bg-[var(--accent-light)] border-l-[var(--accent)] border-y-[var(--border)] border-r-[var(--border)] shadow-sm' 
                                : 'border-l-transparent border-y-[var(--border)]/20 border-r-[var(--border)]/20 bg-[var(--card)]/40 hover:border-l-[var(--accent)]/40 hover:border-y-[var(--border)] hover:border-r-[var(--border)] hover:bg-[var(--glass-hover)] shadow-sm hover:shadow'}`}
                          >
                            <div className="flex items-center gap-2">
                              <Icon size={12} style={{ color: S.color }} className="shrink-0" />
                              <p className={`text-xs flex-1 truncate font-semibold ${isSelected ? 'text-[var(--text)] font-bold' : 'text-[var(--text-secondary)]'}`}>
                                {p.title}
                              </p>
                              <span className={`text-[8px] font-bold py-0.5 px-1.5 rounded-full shrink-0 ${DIFF_STYLE[p.difficulty]}`}>
                                {p.difficulty}
                              </span>
                              <button 
                                onClick={e => { e.stopPropagation(); deleteProblem(p.id, p.title) }}
                                className="opacity-0 group-hover:opacity-100 p-0.5 bg-transparent border-none cursor-pointer text-red-500 hover:text-red-600 transition-opacity flex items-center justify-center shrink-0"
                                title="Delete problem"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                            {p.tags.length > 1 && (
                              <div className="flex flex-wrap gap-1 mt-0.5">
                                {p.tags.slice(1, 4).map(t => (
                                  <span key={t} className="text-[8px] font-semibold text-[var(--text-muted)] bg-[var(--glass)] px-1.5 py-0.2 rounded border border-[var(--border)]/10">#{t}</span>
                                ))}
                                {p.tags.length > 4 && (
                                  <span className="text-[8px] text-[var(--text-muted)] self-center ml-0.5">+{p.tags.length - 4}</span>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}

                </div>
              )
            })}
          </div>

        </div>

        {/* RIGHT COLUMN: Active Problem Workspace */}
        <Card hoverable={false} className="flex flex-col min-h-[520px] p-0 relative overflow-hidden border border-[var(--border)] bg-[var(--surface)] transition-all duration-300 hover:shadow-lg">
          {selected && (
            <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-[var(--accent)]/5 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />
          )}
          {selected ? (
            <>
              {/* Workspace Header */}
              <div className="p-5 md:p-6 border-b border-[var(--border)] bg-[var(--glass)]/10">
                <div className="flex items-center gap-3 mb-2 flex-wrap">
                  <span className={`text-[9px] font-bold py-0.5 px-2 rounded-full shrink-0 ${DIFF_STYLE[selected.difficulty]}`}>
                    {selected.difficulty}
                  </span>
                  {selected.url && (
                    <a href={selected.url} target="_blank" rel="noopener noreferrer"
                       className="flex items-center gap-1.5 text-[11px] text-[var(--accent)] font-bold hover:underline transition-all">
                      <ExternalLink size={12} /> Open in LeetCode
                    </a>
                  )}
                </div>
                <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] font-heading">{selected.title}</h2>

                {/* Status Segment Controller */}
                <div className="flex gap-1.5 mt-4 bg-[var(--glass)] border border-[var(--border)] p-1 rounded-xl w-fit shadow-inner">
                  {Object.entries(STATUS_MAP).map(([s, { label, icon: Icon, color }]) => {
                    const isActive = selected.status === s
                    const activeClasses = 
                      s === 'todo' ? 'bg-zinc-500/10 text-zinc-400 border border-zinc-500/20 shadow-sm' :
                      s === 'in_progress' ? 'bg-[var(--accent-light)] text-[var(--accent)] border border-[var(--accent)]/30 shadow-sm' :
                      'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm'
                    
                    return (
                      <button 
                        key={s} 
                        onClick={() => updateStatus(selected.id, s)}
                        className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all duration-200 border border-transparent
                          ${isActive 
                            ? activeClasses 
                            : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--glass-hover)]'}`}
                      >
                        <Icon size={11} className={`transition-transform duration-200 ${isActive ? 'scale-110' : ''}`} /> 
                        <span>{label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Tag Badges list */}
              {selected.tags.length > 0 && (
                <div className="px-5 md:px-6 py-2.5 border-b border-[var(--border)] flex flex-wrap gap-1.5 items-center">
                  <Tag size={11} className="text-[var(--text-muted)] mr-1 shrink-0" />
                  {selected.tags.map(t => <Badge key={t} className="normal-case text-[9px] py-0.5 px-2">#{t}</Badge>)}
                </div>
              )}

              {/* Workspace Navigation Tabs */}
              <div className="flex border-b border-[var(--border)] bg-[var(--glass)]/5 px-5 md:px-6 py-2">
                <div className="flex bg-[var(--bg-2)]/60 p-0.5 rounded-lg border border-[var(--border)]/40 w-fit">
                  <button
                    onClick={() => setActiveTab('notes')}
                    className={`py-1.5 px-4 text-xs font-semibold rounded-md transition-all duration-200 cursor-pointer flex items-center gap-1.5
                      ${activeTab === 'notes' 
                        ? 'bg-[var(--card)] text-[var(--accent)] shadow-sm font-bold border border-[var(--border)]/40' 
                        : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}
                  >
                    Approach & Notes
                  </button>
                  <button
                    onClick={() => setActiveTab('coach')}
                    className={`py-1.5 px-4 text-xs font-semibold rounded-md transition-all duration-200 cursor-pointer flex items-center gap-1.5
                      ${activeTab === 'coach' 
                        ? 'bg-[var(--card)] text-[var(--accent)] shadow-sm font-bold border border-[var(--border)]/40' 
                        : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}
                  >
                    <Bot size={13} className={activeTab === 'coach' ? 'text-[var(--accent)]' : ''} />
                    AI Coach Review
                  </button>
                </div>
              </div>

              {/* Tab Outputs */}
              {activeTab === 'notes' ? (
                /* NOTES TAB */
                <div className="flex-1 p-5 md:p-6 flex flex-col min-h-0">
                  <div className="flex justify-between items-center mb-3">
                    <div className="flex items-center gap-1.5">
                      <BookOpen size={14} className="text-[var(--accent)]" />
                      <p className="text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">Approach & Analysis</p>
                    </div>
                    
                    <div className="flex gap-1.5">
                      {editNotes ? (
                        <>
                          <Button variant="secondary" onClick={cancelNotes} className="py-1 px-3 text-[10px] rounded-lg">
                            Cancel
                          </Button>
                          <Button onClick={() => saveNotes(notesDraft)} className="py-1 px-3 text-[10px] rounded-lg gap-1">
                            <Check size={11} /> Save
                          </Button>
                        </>
                      ) : (
                        <Button variant="secondary" onClick={startEditing} className="py-1 px-3 text-[10px] rounded-lg gap-1">
                          <Edit3 size={10} /> Edit Notes
                        </Button>
                      )}
                    </div>
                  </div>

                  {editNotes ? (
                    <div className="flex-1 flex flex-col gap-2.5 relative min-h-[240px]">
                      <textarea 
                        id="leetcode-notes-textarea"
                        className="input flex-1 resize-none font-mono text-xs leading-relaxed p-4 rounded-xl border border-[var(--border-strong)] bg-background/20 focus:border-[var(--accent)] w-full min-h-[240px]"
                        placeholder="Explain your approach, runtime complexity (e.g. O(N)), space complexity (e.g. O(1)), code snippets, etc. (Markdown supported)..."
                        value={notesDraft}
                        onChange={e => setNotesDraft(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                            saveNotes(notesDraft)
                          }
                        }}
                      />
                      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 text-[9px] text-[var(--text-muted)] pointer-events-none bg-[var(--glass)] border border-[var(--border)] px-2 py-0.5 rounded shadow-sm">
                        <CornerDownLeft size={8} />
                        <span>Ctrl+Enter to save</span>
                      </div>
                    </div>
                  ) : (
                    <div 
                      onClick={startEditing}
                      title="Click to edit notes"
                      className="leetcode-md-preview flex-1 overflow-y-auto p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-2)]/30 hover:bg-[var(--bg-2)]/50 hover:border-[var(--border-strong)] transition-all cursor-text min-h-[240px] max-h-[420px]"
                    >
                      {selected.notes ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{selected.notes}</ReactMarkdown>
                      ) : (
                        <div className="h-full flex flex-col justify-center items-center gap-2 text-[var(--text-muted)] opacity-70 text-center py-12">
                          <Edit3 size={22} className="opacity-45" />
                          <p className="text-xs font-bold text-[var(--text-secondary)]">No notes captured</p>
                          <p className="text-[10px] max-w-xs leading-normal">Click here to write down algorithms, complexity analyses, or optimized patterns.</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* AI COACH TAB */
                <div className="flex-1 p-5 md:p-6 flex flex-col xl:flex-row gap-5 min-h-[360px]">
                  {/* Left Column: Solution Input */}
                  <div className="flex-1 flex flex-col gap-3 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Code Submission</span>
                      <button 
                        onClick={() => setCoachData(selected.id, { code: '' })} 
                        className="text-[10px] text-red-500 font-semibold hover:underline bg-transparent border-none cursor-pointer flex items-center gap-0.5"
                        title="Clear editor"
                      >
                        Clear code
                      </button>
                    </div>
                    <textarea
                      className="input flex-1 resize-none font-mono text-[11px] leading-relaxed p-4 rounded-xl border border-[var(--border-strong)] bg-background/20 focus:border-[var(--accent)] min-h-[240px] xl:min-h-0"
                      placeholder={'// Paste your C++ / Java / Python solution here\nclass Solution {\npublic:\n    ...\n};'}
                      value={getCoachData(selected.id).code}
                      onChange={e => setCoachData(selected.id, { code: e.target.value })}
                    />
                    <Button 
                      onClick={runReview} 
                      disabled={coachBusy}
                      className="w-full justify-center text-xs py-2.5 font-bold gap-2"
                    >
                      {coachBusy ? <Loader size={14} className="animate-spin" /> : <Bot size={14} />}
                      {coachBusy ? 'AI Coach Reviewing...' : 'Submit to AI Coach'}
                    </Button>
                  </div>

                  {/* Visual divider */}
                  <div className="hidden xl:block w-px bg-[var(--border)]/40 self-stretch" />

                  {/* Right Column: AI Review Markdown Results */}
                  <div className="flex-1 flex flex-col gap-3 min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Coach Feedback Report</span>
                    <div className="flex-1 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--glass)] p-5 text-xs leading-relaxed text-[var(--text-secondary)] min-h-[240px] xl:min-h-0 max-h-[400px] xl:max-h-[500px]">
                      {getCoachData(selected.id).review ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{getCoachData(selected.id).review}</ReactMarkdown>
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center text-[var(--text-muted)] opacity-60 gap-2.5 py-12">
                          <Bot size={28} className="opacity-40" />
                          <p className="font-bold text-[var(--text-secondary)]">Ready for solution review</p>
                          <p className="text-[10px] max-w-xs leading-normal">Paste your code and click "Submit to AI Coach". The coach will check DP sizing, indexing boundaries, and recursion errors.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <EmptyState 
              icon={Code2}
              iconColor="var(--accent)"
              title="Select a LeetCode problem"
              description="Pick any problem from the Explorer directory on the left to view notes, update completion states, or request an automated AI Coach review of your code."
              actionLabel="Add New Problem"
              onAction={() => setShowForm(true)}
            />
          )}
        </Card>

      </div>
    </div>
  )
}