import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { 
  Plus, ExternalLink, Trash2, Search, Tag, X, CheckCircle, Clock, Circle, 
  Code2, Loader, Sparkles, BookOpen, Edit3, Check, CornerDownLeft, 
  Folder, FolderOpen, ChevronDown, ChevronRight, Bot, RotateCcw, ChevronLeft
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

export default function LeetCodePage({ setActive }) {
  const toast = useToast()
  const [problems, setProblems] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ title: '', url: '', difficulty: 'Medium', status: 'todo', tags: [], notes: '', description: '' })
  const [tagInput, setTagInput] = useState('')
  const [search, setSearch] = useState('')
  const [filterDiff, setFilterDiff] = useState('All')
  const [filterStatus, setFilterStatus] = useState('All')
  const [selected, setSelected] = useState(null)
  const [editNotes, setEditNotes] = useState(false)
  const [notesDraft, setNotesDraft] = useState('')
  const [fetching, setFetching] = useState(false)
  const [organizing, setOrganizing] = useState(false)
  
  // Master-detail navigation state: 'list' or 'detail'
  const [view, setView] = useState('list')
  
  // Tab workspace states
  const [activeTab, setActiveTab] = useState('description')
  const [coachSubmissions, setCoachSubmissions] = useState({})
  const [coachBusy, setCoachBusy] = useState(false)

  useEffect(() => { 
    api.getLeetcode().then(setProblems) 
  }, [])

  useEffect(() => {
    setEditNotes(false)
    setNotesDraft('')
    setActiveTab(selected?.description ? 'description' : 'notes')
  }, [selected?.id])

  const getCoachData = (id) => coachSubmissions[id] || { code: '', review: '' }
  const setCoachData = (id, data) => setCoachSubmissions(prev => ({
    ...prev,
    [id]: { ...(prev[id] || { code: '', review: '' }), ...data }
  }))

  const filtered = problems.filter(p => {
    const s = search.toLowerCase()
    return (
      (!search || p.title.toLowerCase().includes(s) || p.tags.some(t => t.toLowerCase().includes(s))) &&
      (filterDiff === 'All' || p.difficulty === filterDiff) &&
      (filterStatus === 'All' || p.status === filterStatus)
    )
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
          url: meta.url || v,
          title: meta.title,
          difficulty: meta.difficulty,
          tags: meta.tags?.slice(0, 5) || f.tags,
          description: meta.description || '',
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
    
    // Autofill local guessed title and URL immediately
    const formattedTitle = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
    setForm(f => ({
      ...f,
      url: url,
      title: formattedTitle,
    }))
    
    setFetching(true)
    try {
      const meta = await api.fetchLCMeta(url)
      setForm(f => ({
        ...f,
        url: meta.url || url,
        title: meta.title || formattedTitle,
        difficulty: meta.difficulty || 'Medium',
        tags: meta.tags?.slice(0, 5) || [],
        description: meta.description || '',
      }))
      toast.success(`Found: ${meta.title} (${meta.difficulty})`)
    } catch {
      toast.warning("Could not auto-fetch metadata from LeetCode. Default fields populated.")
    } finally {
      setFetching(false)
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
      setForm({ title: '', url: '', difficulty: 'Medium', status: 'todo', tags: [], notes: '', description: '' })
      setTagInput('')
      setShowForm(false)
      setSelected(p)
      setView('detail')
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
      if (selected?.id === id) {
        setSelected(null)
        setView('list')
      }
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

  // ── DETAIL VIEW ────────────────────────────────────────────────────────────
  if (view === 'detail' && selected) {
    return (
      <div className="mx-auto flex max-w-content flex-col gap-6 pb-6 scale-in">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]/30">
          <div className="flex items-center gap-3">
            <Button 
              variant="secondary"
              className="flex items-center gap-1 py-1.5 px-3 text-xs rounded-xl"
              onClick={() => setView('list')}
            >
              <ChevronLeft size={14} /> Back to List
            </Button>
            <div className="h-5 w-px bg-[var(--border)]/30" />
            <span className="text-xs font-semibold text-[var(--text-muted)]">Active Problem Workspace</span>
          </div>
        </div>

        {/* Full-width Workspace Card */}
        <Card hoverable={false} className="flex flex-col min-h-[600px] p-0 relative overflow-hidden border border-[var(--border)] bg-[var(--surface)] transition-all duration-300 hover:shadow-lg">
          <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-[var(--accent)]/5 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />
          
          {/* Workspace Header */}
          <div className="p-5 md:p-6 border-b border-[var(--border)] bg-[var(--glass)]/10">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <span className={`text-[10px] font-bold py-1 px-2.5 rounded-full shrink-0 ${DIFF_STYLE[selected.difficulty]}`}>
                  {selected.difficulty}
                </span>
                {selected.url && (
                  <a href={selected.url} target="_blank" rel="noopener noreferrer"
                     className="flex items-center gap-1.5 text-[11px] text-[var(--accent)] font-bold hover:underline transition-all">
                    <ExternalLink size={12} /> Open in LeetCode
                  </a>
                )}
                <Button
                  onClick={async () => {
                    const filename = `${selected.title}.cpp`
                    setFetching(true)
                    try {
                      // 1. Fetch files to see if it exists
                      const r = await api.get('/code/files')
                      const filesList = await r.json()
                      const exists = Array.isArray(filesList) && filesList.find(f => f.name.toLowerCase() === filename.toLowerCase())
                      
                      if (!exists) {
                        // 2. Create C++ file with template
                        const template = `// Solution for ${selected.title}\n// Link: ${selected.url || ''}\n\n#include <bits/stdc++.h>\nusing namespace std;\n\nclass Solution {\npublic:\n    \n};\n`
                        await api.post('/code/files', {
                          name: filename,
                          language: 'cpp',
                          content: template,
                          category: 'LeetCode'
                        })
                      }
                      
                      // 3. Set pending file name
                      localStorage.setItem('code_editor_pending_file_name', filename)
                      
                      // 4. Navigate to editor
                      if (typeof setActive === 'function') {
                        setActive('editor')
                      }
                    } catch (err) {
                      toast.error("Failed to navigate to editor workspace")
                    } finally {
                      setFetching(false)
                    }
                  }}
                  disabled={fetching}
                  className="py-1 px-2.5 text-[10px] rounded-lg flex items-center gap-1 bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white font-bold border-none shadow-[0_2px_8px_rgba(245,158,11,0.15)] cursor-pointer"
                >
                  {fetching ? <Loader size={11} className="animate-spin" /> : <Code2 size={11} />}
                  <span>Code Solution (.cpp)</span>
                </Button>
              </div>
              <Button 
                variant="secondary"
                onClick={e => { deleteProblem(selected.id, selected.title) }}
                className="py-1 px-2.5 text-[10px] text-red-500 hover:text-red-600 rounded-lg flex items-center gap-1"
                title="Delete problem"
              >
                <Trash2 size={11} /> Delete Problem
              </Button>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[var(--text)] font-heading mt-3">{selected.title}</h2>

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
                onClick={() => setActiveTab('description')}
                className={`py-1.5 px-4 text-xs font-semibold rounded-md transition-all duration-200 cursor-pointer flex items-center gap-1.5
                  ${activeTab === 'description' 
                    ? 'bg-[var(--card)] text-[var(--accent)] shadow-sm font-bold border border-[var(--border)]/40' 
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}
              >
                <BookOpen size={13} className={activeTab === 'description' ? 'text-[var(--accent)]' : ''} />
                Description
              </button>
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
          {activeTab === 'description' ? (
            /* DESCRIPTION TAB */
            <div className="flex-1 p-5 md:p-6 flex flex-col min-h-[300px] overflow-y-auto max-h-[550px]">
              {selected.description ? (
                <div 
                  className="leetcode-description text-xs leading-relaxed text-[var(--text-secondary)]"
                  dangerouslySetInnerHTML={{ __html: selected.description }}
                />
              ) : (
                <div className="h-full flex flex-col justify-center items-center gap-2 text-[var(--text-muted)] opacity-70 text-center py-12">
                  <BookOpen size={22} className="opacity-45" />
                  <p className="text-xs font-bold text-[var(--text-secondary)]">No description available</p>
                  {selected.url ? (
                    <>
                      <p className="text-[10px] max-w-xs leading-normal mb-2">Metadata was not fetched during creation. You can sync it now.</p>
                      <Button 
                        onClick={async () => {
                          setFetching(true)
                          try {
                            const meta = await api.fetchLCMeta(selected.url)
                            const updated = await api.updateLeetcode(selected.id, {
                              description: meta.description,
                              difficulty: meta.difficulty,
                              tags: meta.tags,
                            })
                            setProblems(prev => prev.map(x => x.id === selected.id ? updated : x))
                            setSelected(updated)
                            toast.success("Successfully synced metadata!")
                          } catch {
                            toast.error("Failed to sync metadata from LeetCode")
                          } finally {
                            setFetching(false)
                          }
                        }}
                        disabled={fetching}
                        className="text-xs py-1.5 px-3 flex items-center gap-1.5"
                      >
                        {fetching ? <Loader size={12} className="animate-spin" /> : <RotateCcw size={12} />}
                        Sync Problem Metadata
                      </Button>
                    </>
                  ) : (
                    <p className="text-[10px] max-w-xs leading-normal">This problem has no LeetCode URL, so metadata cannot be synced.</p>
                  )}
                </div>
              )}
            </div>
          ) : activeTab === 'notes' ? (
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
                <div className="flex-1 flex flex-col gap-2.5 relative min-h-[300px]">
                  <textarea 
                    id="leetcode-notes-textarea"
                    className="input flex-1 resize-none font-mono text-xs leading-relaxed p-4 rounded-xl border border-[var(--border-strong)] bg-background/20 focus:border-[var(--accent)] w-full min-h-[300px]"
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
                  className="leetcode-md-preview flex-1 overflow-y-auto p-5 rounded-xl border border-[var(--border)] bg-[var(--bg-2)]/30 hover:bg-[var(--bg-2)]/50 hover:border-[var(--border-strong)] transition-all cursor-text min-h-[300px]"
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
            <div className="flex-1 p-5 md:p-6 flex flex-col xl:flex-row gap-5 min-h-[400px]">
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
                  className="input flex-1 resize-none font-mono text-[11px] leading-relaxed p-4 rounded-xl border border-[var(--border-strong)] bg-background/20 focus:border-[var(--accent)] min-h-[300px]"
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
                <div className="flex-1 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--glass)] p-5 text-xs leading-relaxed text-[var(--text-secondary)] min-h-[300px]">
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
        </Card>
      </div>
    )
  }

  // ── LIST VIEW ──────────────────────────────────────────────────────────────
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

      {/* Action Row & Filters */}
      <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between bg-[var(--card)] p-4 rounded-2xl border border-[var(--border)]/60 shadow-sm">
        <div className="flex flex-1 gap-2 items-center">
          <div className="relative flex-1 max-w-md">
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
            className="px-4 py-2 text-xs flex items-center gap-1.5 shrink-0"
            title="Add LeetCode problem"
          >
            <Plus size={14} /> Add Problem
          </Button>
          <Button 
            variant="secondary" 
            className="px-4 py-2 text-xs flex items-center gap-1.5 shrink-0" 
            onClick={handleOrganize}
            disabled={organizing || problems.length === 0}
            title="Auto-tag problems with AI"
          >
            {organizing ? <Loader size={13} className="animate-spin" /> : <Sparkles size={13} />}
            <span>Auto-Tag</span>
          </Button>
        </div>

        {/* Quick Filters inline */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-[var(--text-secondary)]">
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mr-1">Difficulty:</span>
            {['All', 'Easy', 'Medium', 'Hard'].map(d => (
              <button 
                key={d} 
                onClick={() => setFilterDiff(d)}
                className={`text-[10px] px-2.5 py-1 rounded-full border transition-all cursor-pointer font-bold
                  ${filterDiff === d 
                    ? 'border-[var(--accent)] bg-[var(--accent-light)] text-[var(--accent)]' 
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'}`}
              >
                {d}
              </button>
            ))}
          </div>
          <div className="h-4 w-px bg-[var(--border)]/40 animate-pulse" />
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mr-1">Status:</span>
            {['All', 'todo', 'in_progress', 'done'].map(s => (
              <button 
                key={s} 
                onClick={() => setFilterStatus(s)}
                className={`text-[10px] px-2.5 py-1 rounded-full border transition-all cursor-pointer font-bold capitalize
                  ${filterStatus === s 
                    ? 'border-[var(--accent)] bg-[var(--accent-light)] text-[var(--accent)]' 
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'}`}
              >
                {s === 'in_progress' ? 'Active' : s === 'todo' ? 'To Do' : s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Add Problem Form Overlay */}
      {showForm && (
        <Card hoverable={false} className="p-5 flex flex-col gap-4 scale-in border-[var(--accent)]/20 bg-[var(--accent-light)]/5">
          <div className="flex justify-between items-center pb-2 border-b border-[var(--border)]/40">
            <p className="text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">Add LeetCode Problem</p>
            <button onClick={() => setShowForm(false)} className="p-1 bg-transparent border-none text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer">
              <X size={14} />
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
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
                <Button 
                  variant="secondary"
                  className="text-xs shrink-0 py-1.5 px-3"
                  onClick={searchAndFetchProblem}
                  disabled={fetching || !(form.url || form.title).trim()}
                >
                  Search & Fetch
                </Button>
              </div>

              {form.url && (
                <Input 
                  className="text-xs w-full" 
                  placeholder="Problem Title"
                  value={form.title} 
                  onChange={e => setForm(f => ({...f, title: e.target.value}))} 
                />
              )}
            </div>

            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <select 
                  className="input text-xs py-2 px-2 bg-[var(--glass)] text-[var(--text)] border-[var(--border)] outline-none focus:border-[var(--accent)]" 
                  value={form.difficulty}
                  onChange={e => setForm(f => ({...f, difficulty: e.target.value}))}
                >
                  {['Easy', 'Medium', 'Hard'].map(d => <option key={d}>{d}</option>)}
                </select>
                <select 
                  className="input text-xs py-2 px-2 bg-[var(--glass)] text-[var(--text)] border-[var(--border)] outline-none focus:border-[var(--accent)]" 
                  value={form.status}
                  onChange={e => setForm(f => ({...f, status: e.target.value}))}
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>
              <div className="relative">
                <Input 
                  className="text-xs w-full" 
                  placeholder="Add custom tag (Press Enter)" 
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addTag()} 
                />
              </div>
            </div>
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

          <Button className="w-full justify-center text-xs py-2.5 font-bold mt-2" onClick={createProblem}>
            Create Problem Entry
          </Button>
        </Card>
      )}

      {/* Grid List View of wide problem tabs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length === 0 && (
          <div className="col-span-full text-center py-12 text-xs text-[var(--text-muted)] opacity-60 border border-dashed border-[var(--border)] rounded-2xl bg-[var(--glass)]">
            No problems matched filters
          </div>
        )}
        {filtered.map(p => {
          const S = STATUS_MAP[p.status] || STATUS_MAP.todo
          const Icon = S.icon
          return (
            <div 
              key={p.id} 
              onClick={() => { setSelected(p); setView('detail') }}
              className="group relative flex flex-col justify-between p-5 rounded-2xl cursor-pointer border border-[var(--border)]/60 bg-[var(--card)] hover:border-[var(--accent)]/40 hover:bg-[var(--glass-hover)] shadow-sm hover:shadow-md transition-all duration-200 gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-[var(--bg-2)]/60 border border-[var(--border)]/30 shrink-0">
                    <Icon size={16} style={{ color: S.color }} />
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text)] truncate">
                    {p.title}
                  </h3>
                </div>
                
                <span className={`text-[9px] font-bold py-1 px-2.5 rounded-full shrink-0 ${DIFF_STYLE[p.difficulty]}`}>
                  {p.difficulty}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[var(--border)]/20 pt-3 mt-1">
                {/* AI Tags */}
                <div className="flex flex-wrap gap-1.5 overflow-hidden">
                  {p.tags && p.tags.length > 0 ? (
                    p.tags.slice(0, 3).map(t => (
                      <span key={t} className="text-[9px] font-semibold text-[var(--accent)] bg-[var(--accent-light)] px-2.5 py-0.5 rounded-md border border-[var(--accent)]/10">
                        #{t}
                      </span>
                    ))
                  ) : (
                    <span className="text-[9px] text-[var(--text-muted)] font-medium">No tags</span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button 
                    onClick={e => { e.stopPropagation(); deleteProblem(p.id, p.title) }}
                    className="opacity-0 group-hover:opacity-100 p-1.5 bg-transparent border-none cursor-pointer text-red-500 hover:text-red-600 transition-opacity flex items-center justify-center rounded-lg hover:bg-red-500/5"
                    title="Delete problem"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

    </div>
  )
}