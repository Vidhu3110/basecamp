import { useEffect, useState, useRef } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Plus, ExternalLink, Trash2, Search, Tag, X, CheckCircle, Clock, Circle, Code2, Loader, Sparkles, BookOpen, Edit3, Check, CornerDownLeft, Folder, FolderOpen, ChevronDown, ChevronRight } from 'lucide-react'

const DIFF_MAP = { Easy: 'badge-easy', Medium: 'badge-medium', Hard: 'badge-hard' }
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

  useEffect(() => { 
    api.getLeetcode().then(setProblems) 
  }, [])

  useEffect(() => {
    setEditNotes(false)
    setNotesDraft('')
  }, [selected?.id])

  const toggleTag = (tagName) => {
    setExpandedTags(prev => ({
      ...prev,
      [tagName]: prev[tagName] === false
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

  const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0

  return (
    <>
    <div className="fade-up" style={{display:'flex', gap:'16px', height:'calc(100vh - 100px)'}}>

      {/* LEFT PANEL */}
      <div style={{width:'320px', flexShrink:0, display:'flex', flexDirection:'column', gap:'12px'}}>

        {/* Stats card */}
        <div className="glass" style={{padding:'16px', borderRadius:'14px', border:'1px solid var(--glass-border)'}}>
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'10px'}}>
            <h3 style={{fontSize:'0.75rem', fontWeight:800, color:'var(--text)', letterSpacing:'0.05em', textTransform:'uppercase'}}>LeetCode Progress</h3>
            <span style={{fontSize:'0.75rem', fontWeight:800, color:'var(--accent)'}}>{pct}%</span>
          </div>
          
          <div style={{height:'6px', borderRadius:'99px', background:'var(--glass)', overflow:'hidden', border:'1px solid var(--glass-border-subtle)', position:'relative', marginBottom:'14px'}}>
            <div style={{height:'100%', width:`${pct}%`, background:'linear-gradient(90deg, var(--accent), var(--accent-2))', borderRadius:'99px', transition:'width 0.6s cubic-bezier(0.4, 0, 0.2, 1)', boxShadow:'0 0 10px rgba(var(--accent-rgb), 0.3)'}} />
          </div>

          <div style={{display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:'6px'}}>
            {[
              {label:'Easy',   done:stats.easyDone,   total:stats.easy,   color:'#10b981', bg:'rgba(16, 185, 129, 0.1)'},
              {label:'Medium', done:stats.mediumDone, total:stats.medium, color:'#f59e0b', bg:'rgba(245, 158, 11, 0.1)'},
              {label:'Hard',   done:stats.hardDone,   total:stats.hard,   color:'#ef4444', bg:'rgba(239, 68, 68, 0.1)'},
            ].map(s => (
              <div key={s.label} style={{
                textAlign:'center', 
                padding:'6px 2px', 
                borderRadius:'8px', 
                background: s.bg,
                border: `1px solid color-mix(in srgb, ${s.color} 15%, transparent)`
              }}>
                <p style={{fontSize:'0.6rem', fontWeight:600, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.02em', marginBottom:'2px'}}>{s.label}</p>
                <p style={{fontSize:'0.82rem', fontWeight:700, color:s.color}}>
                  {s.done}<span style={{fontSize:'0.65rem', color:'var(--text-muted)', fontWeight:400}}>/</span>{s.total}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Search + Add */}
        <div style={{display:'flex', gap:'8px', alignItems:'center'}}>
          <div style={{position:'relative', flex:1}}>
            <Search size={13} style={{position:'absolute', left:'10px', top:'50%', transform:'translateY(-50%)', color:'var(--text-muted)'}} />
            <input className="input" style={{paddingLeft:'30px', fontSize:'0.82rem', width:'100%'}}
                   placeholder="Search problems…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary" style={{padding:'8px 12px', height:'36px', display:'flex', alignItems:'center', justifyContent:'center'}} onClick={() => setShowForm(v => !v)} title="Add problem">
            <Plus size={15} />
          </button>
          <button 
            className="btn btn-secondary" 
            style={{padding:'8px 10px', fontSize:'0.72rem', fontWeight:700, gap:'6px', display:'flex', alignItems:'center', justifyContent:'center', height:'36px'}} 
            onClick={handleOrganize}
            disabled={organizing || problems.length === 0}
            title="Auto-generate algorithmic tags with AI"
          >
            {organizing ? <Loader size={12} style={{animation:'spin 1s linear infinite'}} /> : <Sparkles size={12} />}
            <span>AI Organize</span>
          </button>
        </div>

        {/* Filters */}
        <div style={{display:'flex', flexDirection:'column', gap:'6px', background:'var(--surface)', padding:'10px', borderRadius:'12px', border:'1px solid var(--glass-border-subtle)'}}>
          <div style={{display:'flex', gap:'4px', flexWrap:'wrap', alignItems:'center'}}>
            <span style={{fontSize:'0.62rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', width:'42px'}}>Diff:</span>
            {['All','Easy','Medium','Hard'].map(d => (
              <button key={d} onClick={() => setFilterDiff(d)}
                style={{
                  fontSize:'0.65rem', padding:'3px 8px', borderRadius:'99px', cursor:'pointer',
                  border:`1px solid ${filterDiff===d ? 'var(--accent)' : 'transparent'}`,
                  background: filterDiff===d ? 'var(--accent-light)' : 'transparent',
                  color: filterDiff===d ? 'var(--accent)' : 'var(--text-muted)',
                  fontWeight: filterDiff===d ? 700 : 500,
                  transition: 'all 0.15s ease'
                }}>{d}</button>
            ))}
          </div>
          <div style={{display:'flex', gap:'4px', flexWrap:'wrap', alignItems:'center'}}>
            <span style={{fontSize:'0.62rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', width:'42px'}}>Status:</span>
            {['All','todo','in_progress','done'].map(s => (
              <button key={s} onClick={() => setFilterStatus(s)}
                style={{
                  fontSize:'0.65rem', padding:'3px 8px', borderRadius:'99px', cursor:'pointer',
                  border:`1px solid ${filterStatus===s ? 'var(--accent-2)' : 'transparent'}`,
                  background: filterStatus===s ? 'color-mix(in srgb, var(--accent-2) 15%, transparent)' : 'transparent',
                  color: filterStatus===s ? 'var(--accent-2)' : 'var(--text-muted)',
                  fontWeight: filterStatus===s ? 700 : 500,
                  transition: 'all 0.15s ease',
                  textTransform:'capitalize'
                }}>{s === 'in_progress' ? 'Active' : s}</button>
            ))}
          </div>
        </div>

        {/* Add form */}
        {showForm && (
          <div className="glass-sm scale-in" style={{padding:'14px', borderRadius:'12px', border:'1px solid var(--glass-border)', display:'flex', flexDirection:'column', gap:'8px'}}>
            <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
              <p style={{fontWeight:700, fontSize:'0.75rem', color:'var(--text)', textTransform:'uppercase', letterSpacing:'0.03em'}}>Add Problem</p>
              <button onClick={() => setShowForm(false)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--text-muted)', padding:0, display:'flex', alignItems:'center'}}>
                <X size={14} />
              </button>
            </div>
            <div style={{display:'flex', flexDirection:'column', gap:'8px'}}>
              <div style={{position:'relative'}}>
                <input className="input" style={{fontSize:'0.82rem', paddingRight: fetching ? '36px' : '14px', width:'100%'}}
                       placeholder="Paste LeetCode URL or enter title"
                       value={form.url || form.title}
                       onChange={e => handleUrlInput(e.target.value)} autoFocus />
                {fetching && (
                  <div style={{position:'absolute', right:'10px', top:'50%', transform:'translateY(-50%)'}}>
                    <Loader size={14} style={{color:'var(--accent)', animation:'spin 0.8s linear infinite'}} />
                  </div>
                )}
              </div>
              {form.url && (
                <input className="input" style={{fontSize:'0.82rem', width:'100%'}} placeholder="Title"
                       value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))} />
              )}
              <div style={{display:'flex', gap:'8px'}}>
                <select className="input" style={{fontSize:'0.82rem', flex:1}} value={form.difficulty}
                        onChange={e => setForm(f => ({...f, difficulty: e.target.value}))}>
                  {['Easy','Medium','Hard'].map(d => <option key={d}>{d}</option>)}
                </select>
                <select className="input" style={{fontSize:'0.82rem', flex:1}} value={form.status}
                        onChange={e => setForm(f => ({...f, status: e.target.value}))}>
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>
              <div style={{display:'flex', gap:'6px'}}>
                <input className="input" style={{fontSize:'0.82rem', flex:1}} placeholder="Add tag… (Press Enter)" value={tagInput}
                       onChange={e => setTagInput(e.target.value)}
                       onKeyDown={e => e.key === 'Enter' && addTag()} />
              </div>
              {form.tags.length > 0 && (
                <div style={{display:'flex', flexWrap:'wrap', gap:'4px'}}>
                  {form.tags.map(t => (
                    <span key={t} className="tag-pill" style={{cursor:'pointer', fontSize:'0.65rem', padding:'2px 8px'}}
                          onClick={() => setForm(f => ({...f, tags: f.tags.filter(x => x !== t)}))}>
                      #{t} <X size={8} style={{marginLeft:'2px'}} />
                    </span>
                  ))}
                </div>
              )}
              <button className="btn btn-primary" style={{width:'100%', justifyContent:'center', fontSize:'0.8rem', padding:'8px', height:'36px', borderRadius:'10px'}}
                      onClick={createProblem}>
                Add Problem
              </button>
            </div>
          </div>
        )}

        {/* Problem list */}
        <div style={{flex:1, overflowY:'auto', display:'flex', flexDirection:'column', gap:'8px'}} className="scrollbar-hide">
          {filtered.length === 0 && (
            <div style={{textAlign:'center', padding:'32px 0', color:'var(--text-muted)', fontSize:'0.82rem'}}>
              No problems found
            </div>
          )}
          {sortedTags.map(cat => {
            const problemsInGroup = groupedProblems[cat]
            const isExpanded = expandedTags[cat] !== false
            return (
              <div key={cat} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {/* Folder Header */}
                <div 
                  onClick={() => toggleTag(cat)}
                  style={{
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between',
                    padding: '8px 12px', 
                    borderRadius: '10px', 
                    background: 'var(--glass)', 
                    border: '1px solid var(--glass-border-subtle)',
                    cursor: 'pointer',
                    userSelect: 'none',
                    transition: 'all 0.15s ease'
                  }}
                  className="leetcode-folder-header"
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {isExpanded ? <FolderOpen size={14} style={{ color: 'var(--accent)' }} /> : <Folder size={14} style={{ color: 'var(--text-muted)' }} />}
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>{cat}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ 
                      fontSize: '0.62rem', 
                      fontWeight: 700, 
                      color: 'var(--text-muted)', 
                      background: 'var(--glass-border-subtle)', 
                      padding: '2px 6px', 
                      borderRadius: '99px' 
                    }}>
                      {problemsInGroup.length}
                    </span>
                    {isExpanded ? <ChevronDown size={12} style={{ color: 'var(--text-muted)' }} /> : <ChevronRight size={12} style={{ color: 'var(--text-muted)' }} />}
                  </div>
                </div>

                {/* Problems inside group */}
                {isExpanded && (
                  <div style={{ 
                    display: 'flex', 
                    flexDirection: 'column', 
                    gap: '6px', 
                    paddingLeft: '10px', 
                    borderLeft: '1.5px dashed var(--glass-border-subtle)',
                    marginLeft: '18px',
                    marginTop: '4px',
                    marginBottom: '8px'
                  }}>
                    {problemsInGroup.map(p => {
                      const S = STATUS_MAP[p.status] || STATUS_MAP.todo
                      const Icon = S.icon
                      const isSelected = selected?.id === p.id
                      return (
                        <div key={p.id} onClick={() => setSelected(p)}
                             style={{
                               padding:'10px 12px', borderRadius:'10px', cursor:'pointer',
                               background: isSelected ? 'var(--accent-light)' : 'var(--glass)',
                               border: `1px solid ${isSelected ? 'var(--accent)' : 'var(--glass-border-subtle)'}`,
                               backdropFilter:'blur(16px)', WebkitBackdropFilter:'blur(16px)',
                               transition:'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                               boxShadow: isSelected ? '0 4px 16px rgba(var(--accent-rgb), 0.08)' : 'none',
                             }}
                             className="leetcode-item-card">
                          <div style={{display:'flex', alignItems:'center', gap:'8px'}}>
                            <Icon size={13} style={{color:S.color, flexShrink:0, transition:'transform 0.2s'}} className="status-icon" />
                            <p style={{
                              fontSize:'0.78rem', 
                              fontWeight: isSelected ? 600 : 500, 
                              flex:1, 
                              overflow:'hidden', 
                              textOverflow:'ellipsis', 
                              whiteSpace:'nowrap', 
                              color: isSelected ? 'var(--text)' : 'var(--text-secondary)'
                            }}>
                              {p.title}
                            </p>
                            <span className={`badge ${DIFF_MAP[p.difficulty] || ''}`} style={{fontSize:'0.58rem', padding:'1px 5px'}}>
                              {p.difficulty}
                            </span>
                            <button onClick={e => { e.stopPropagation(); deleteProblem(p.id, p.title) }}
                                    className="delete-btn"
                                    style={{
                                      background:'none', border:'none', cursor:'pointer', color:'var(--accent-danger)', 
                                      padding:'2px', display:'flex', alignItems:'center', justifyContent:'center',
                                      opacity: 0, transition:'opacity 0.2s, transform 0.2s'
                                    }}>
                              <Trash2 size={11} />
                            </button>
                          </div>
                          {p.tags.length > 1 && (
                            <div style={{display:'flex', flexWrap:'wrap', gap:'3px', marginTop:'6px'}}>
                              {p.tags.slice(1, 4).map(t => (
                                <span key={t} className="tag-pill" style={{fontSize:'0.58rem', padding:'1px 5px'}}>#{t}</span>
                              ))}
                              {p.tags.length > 4 && (
                                <span style={{fontSize:'0.58rem', color:'var(--text-muted)', alignSelf:'center', marginLeft:'2px'}}>+{p.tags.length - 4}</span>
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

      {/* RIGHT PANEL */}
      <div className="glass" style={{flex:1, overflow:'hidden', display:'flex', flexDirection:'column', borderRadius:'16px', border:'1px solid var(--glass-border)'}}>
        {selected ? (
          <>
            {/* Header */}
            <div style={{padding:'20px 24px', borderBottom:'1px solid var(--glass-border-subtle)'}}>
              <div style={{display:'flex', alignItems:'center', gap:'10px', marginBottom:'8px'}}>
                <span className={`badge ${DIFF_MAP[selected.difficulty] || ''}`}>{selected.difficulty}</span>
                {selected.url && (
                  <a href={selected.url} target="_blank" rel="noopener noreferrer"
                     style={{display:'flex', alignItems:'center', gap:'4px', fontSize:'0.75rem', color:'var(--accent)', textDecoration:'none', fontWeight:600}}
                     className="hover:underline">
                    <ExternalLink size={12} /> Open in LeetCode
                  </a>
                )}
              </div>
              <h2 style={{fontWeight:800, fontSize:'1.35rem', letterSpacing:'-0.02em', color:'var(--text)'}}>{selected.title}</h2>

              {/* Status buttons */}
              <div style={{display:'flex', gap:'4px', marginTop:'16px', background:'var(--glass)', padding:'4px', borderRadius:'10px', width:'fit-content', border:'1px solid var(--glass-border-subtle)'}}>
                {Object.entries(STATUS_MAP).map(([s, { label, icon: Icon, color }]) => {
                  const isActive = selected.status === s
                  return (
                    <button key={s} onClick={() => updateStatus(selected.id, s)}
                      style={{
                        display:'flex', alignItems:'center', gap:'6px',
                        padding:'6px 14px', borderRadius:'8px', fontSize:'0.75rem',
                        fontWeight:600, cursor:'pointer', border:'none',
                        transition:'all 0.2s ease',
                        background: isActive ? (s === 'done' ? 'rgba(16, 185, 129, 0.15)' : s === 'in_progress' ? 'var(--accent-light)' : 'rgba(100, 116, 139, 0.15)') : 'transparent',
                        color: isActive ? (s === 'done' ? '#10b981' : s === 'in_progress' ? 'var(--accent)' : 'var(--text-muted)') : 'var(--text-muted)',
                      }}>
                      <Icon size={12} /> {label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Tags */}
            {selected.tags.length > 0 && (
              <div style={{padding:'12px 24px', borderBottom:'1px solid var(--glass-border-subtle)', display:'flex', flexWrap:'wrap', gap:'6px', alignItems:'center'}}>
                <Tag size={11} style={{color:'var(--text-muted)', marginRight:'4px'}} />
                {selected.tags.map(t => <span key={t} className="tag-pill" style={{fontSize:'0.68rem', padding:'2px 8px'}}>#{t}</span>)}
              </div>
            )}

            {/* Notes */}
            <div style={{flex:1, padding:'24px', display:'flex', flexDirection:'column', overflow:'hidden'}}>
              <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'12px'}}>
                <div style={{display:'flex', alignItems:'center', gap:'6px'}}>
                  <BookOpen size={16} style={{color:'var(--accent)'}} />
                  <p style={{fontWeight:750, fontSize:'0.85rem', color:'var(--text)', textTransform:'uppercase', letterSpacing:'0.03em'}}>Approach & Notes</p>
                </div>
                
                <div style={{display:'flex', gap:'6px'}}>
                  {editNotes ? (
                    <>
                      <button onClick={cancelNotes}
                              className="btn btn-secondary"
                              style={{padding:'4px 10px', fontSize:'0.72rem', height:'28px', borderRadius:'6px'}}>
                        Cancel
                      </button>
                      <button onClick={() => saveNotes(notesDraft)}
                              className="btn btn-primary"
                              style={{padding:'4px 10px', fontSize:'0.72rem', height:'28px', borderRadius:'6px', gap:'4px'}}>
                        <Check size={12} /> Save
                      </button>
                    </>
                  ) : (
                    <button onClick={startEditing}
                            className="btn btn-secondary"
                            style={{padding:'4px 12px', fontSize:'0.72rem', height:'28px', borderRadius:'6px', gap:'4px'}}>
                      <Edit3 size={11} /> Edit
                    </button>
                  )}
                </div>
              </div>

              {editNotes ? (
                <div style={{flex:1, display:'flex', flexDirection:'column', gap:'6px', position:'relative'}}>
                  <textarea 
                    id="leetcode-notes-textarea"
                    className="input" 
                    style={{
                      flex:1, resize:'none', fontFamily:'"JetBrains Mono", monospace', fontSize:'0.82rem', 
                      lineHeight:1.6, padding:'14px', borderRadius:'12px', border:'1px solid var(--border-strong)',
                      background:'rgba(12,12,16,0.3)', width:'100%'
                    }}
                    placeholder="Enter approach, complexity, edge cases in Markdown..."
                    value={notesDraft}
                    onChange={e => setNotesDraft(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        saveNotes(notesDraft)
                      }
                    }}
                  />
                  <div style={{position:'absolute', bottom:'10px', right:'10px', display:'flex', alignItems:'center', gap:'4px', fontSize:'0.65rem', color:'var(--text-muted)', pointerEvents:'none', background:'var(--surface)', padding:'2px 6px', borderRadius:'4px', border:'1px solid var(--glass-border-subtle)'}}>
                    <CornerDownLeft size={8} />
                    <span>Ctrl+Enter to save</span>
                  </div>
                </div>
              ) : (
                <div 
                  onClick={startEditing}
                  title="Click to edit notes"
                  className="leetcode-md-preview"
                  style={{
                    flex:1, overflowY:'auto', padding:'20px', borderRadius:'14px',
                    background:'var(--glass)', border:'1px solid var(--glass-border-subtle)',
                    fontFamily:'sans-serif', fontSize:'0.85rem', lineHeight:1.8,
                    color: selected.notes ? 'var(--text-secondary)' : 'var(--text-muted)',
                    cursor:'text', transition:'all 0.2s',
                  }}>
                  {selected.notes ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{selected.notes}</ReactMarkdown>
                  ) : (
                    <div style={{height:'100%', display:'flex', flexDirection:'column', justifyContent:'center', alignItems:'center', gap:'8px', color:'var(--text-muted-2)', fontStyle:'italic', opacity:0.7, minHeight:'180px'}}>
                      <Edit3 size={24} style={{opacity:0.5}} />
                      <p style={{fontSize:'0.78rem', margin:0}}>No notes yet.</p>
                      <p style={{fontSize:'0.7rem', margin:0, opacity:0.8}}>Click here or click Edit to add your approach, complexity analysis, code snippets, etc.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <div style={{flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'12px', color:'var(--text-muted)'}}>
            <Code2 size={40} style={{opacity:0.35, color:'var(--accent)'}} />
            <p style={{fontWeight:600, fontSize:'0.9rem', color:'var(--text-secondary)'}}>Select a LeetCode problem to view details</p>
            <button className="btn btn-primary" onClick={() => setShowForm(true)} style={{borderRadius:'10px'}}>
              <Plus size={14} style={{marginRight:'2px'}} /> Add your first problem
            </button>
          </div>
        )}
      </div>
    </div>
    <style>{`
      /* Badges */
      .badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 4px 10px;
        font-size: 0.65rem;
        font-weight: 700;
        border-radius: 99px;
        text-transform: capitalize;
        letter-spacing: 0.02em;
        border: 1px solid transparent;
      }
      .badge-easy {
        background: rgba(16, 185, 129, 0.1) !important;
        color: #10b981 !important;
        border-color: rgba(16, 185, 129, 0.2) !important;
      }
      .badge-medium {
        background: rgba(245, 158, 11, 0.1) !important;
        color: #f59e0b !important;
        border-color: rgba(245, 158, 11, 0.2) !important;
      }
      .badge-hard {
        background: rgba(239, 68, 68, 0.1) !important;
        color: #ef4444 !important;
        border-color: rgba(239, 68, 68, 0.2) !important;
      }

      /* Hover states for cards & folder headers */
      .leetcode-folder-header:hover {
        background: var(--glass-hover) !important;
        border-color: var(--glass-border) !important;
      }
      .leetcode-item-card {
        position: relative;
      }
      .leetcode-item-card:hover {
        transform: translateY(-1px);
        border-color: var(--glass-border) !important;
        background: var(--glass-hover) !important;
      }
      .leetcode-item-card::after {
        content: '';
        position: absolute;
        inset: 0;
        pointer-events: auto;
        z-index: -1;
        transition: transform 0.2s ease;
      }
      .leetcode-item-card:hover::after {
        transform: translateY(1px);
      }
      .leetcode-item-card:hover .delete-btn {
        opacity: 0.65 !important;
      }
      .leetcode-item-card:hover .delete-btn:hover {
        opacity: 1 !important;
        transform: scale(1.1);
      }
      .leetcode-item-card:hover .status-icon {
        transform: scale(1.1);
      }

      /* Markdown Canvas Area */
      .leetcode-md-preview { 
        color: var(--text-secondary); 
        font-size: 0.85rem; 
        line-height: 1.8; 
      }
      .leetcode-md-preview h1, .leetcode-md-preview h2, .leetcode-md-preview h3, .leetcode-md-preview h4 { 
        font-weight: 700; 
        letter-spacing: -0.02em; 
        margin: 1.2em 0 0.4em; 
        color: var(--text); 
      }
      .leetcode-md-preview h1 { font-size: 1.25rem; border-bottom: 1px solid var(--glass-border-subtle); padding-bottom: 4px; } 
      .leetcode-md-preview h2 { font-size: 1.1rem; } 
      .leetcode-md-preview h3 { font-size: 0.95rem; }
      .leetcode-md-preview p { margin: 0.5em 0; }
      .leetcode-md-preview ul, .leetcode-md-preview ol { padding-left: 1.3em; margin: 0.4em 0; }
      .leetcode-md-preview li { margin: 0.2em 0; }
      .leetcode-md-preview code { 
        background: var(--accent-light); 
        color: var(--accent); 
        padding: 2px 5px; 
        border-radius: 4px; 
        font-family: 'JetBrains Mono', monospace; 
        font-size: 0.85em; 
      }
      .leetcode-md-preview pre { 
        background: rgba(12, 12, 16, 0.4); 
        border: 1px solid var(--glass-border-subtle); 
        border-radius: 8px; 
        padding: 12px; 
        overflow-x: auto; 
        margin: 0.8em 0; 
      }
      .leetcode-md-preview pre code { background: none; color: var(--text); padding: 0; font-size: 0.8em; }
      .leetcode-md-preview blockquote { 
        border-left: 3px solid var(--accent); 
        padding-left: 10px; 
        margin: 0.6em 0; 
        color: var(--text-muted); 
        font-style: italic; 
      }
      .leetcode-md-preview hr { border: none; border-top: 1px solid var(--glass-border-subtle); margin: 1.2em 0; }
      .leetcode-md-preview a { color: var(--accent); text-decoration: none; font-weight: 500; } 
      .leetcode-md-preview a:hover { text-decoration: underline; }
      .leetcode-md-preview strong { font-weight: 600; color: var(--text); }
      .leetcode-md-preview table { border-collapse: collapse; width: 100%; margin: 1em 0; }
      .leetcode-md-preview th, .leetcode-md-preview td { border: 1px solid var(--glass-border-subtle); padding: 6px 10px; text-align: left; }
      .leetcode-md-preview th { background: var(--glass); font-weight: 600; }
      
      .leetcode-md-preview:hover {
        border-color: var(--glass-border) !important;
        background: rgba(var(--accent-rgb), 0.02) !important;
      }
      
      @keyframes spin { to { transform: rotate(360deg); } }
    `}</style>
    </>
  )
}