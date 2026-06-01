import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { Plus, ExternalLink, Trash2, Search, Tag, X, CheckCircle, Clock, Circle, Code2, Loader } from 'lucide-react'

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
  const [fetching, setFetching] = useState(false)

  useEffect(() => { api.getLeetcode().then(setProblems) }, [])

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
    medium: problems.filter(p => p.difficulty === 'Medium').length,
    hard: problems.filter(p => p.difficulty === 'Hard').length,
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
      // It's a full LC URL — set url and try to derive title from slug for now
      const slug = lcUrlMatch[1]
      const titleFromSlug = slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
      setForm(f => ({ ...f, url: v, title: titleFromSlug }))
      // Auto-fetch metadata from backend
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
        // silently keep the slug-derived title
      } finally {
        setFetching(false)
      }
    } else {
      setForm(f => ({ ...f, title: v }))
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
    } catch { toast.error('Failed to add problem') }
  }

  const updateStatus = async (id, status) => {
    try {
      const p = await api.updateLeetcode(id, { status })
      setProblems(prev => prev.map(x => x.id === id ? p : x))
      if (selected?.id === id) setSelected(p)
      toast.success(`Marked ${status.replace('_', ' ')}`)
    } catch { toast.error('Failed to update status') }
  }

  const saveNotes = async () => {
    try {
      const p = await api.updateLeetcode(selected.id, { notes: selected.notes })
      setProblems(prev => prev.map(x => x.id === p.id ? p : x))
      setEditNotes(false)
      toast.success('Notes saved')
    } catch { toast.error('Failed to save notes') }
  }

  const deleteProblem = async (id, title) => {
    try {
      await api.deleteLeetcode(id)
      setProblems(prev => prev.filter(x => x.id !== id))
      if (selected?.id === id) setSelected(null)
      toast.success(`"${title}" removed`)
    } catch { toast.error('Failed to delete') }
  }

  const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0

  return (
    <>
    <div className="fade-up" style={{display:'flex', gap:'16px', height:'calc(100vh - 100px)'}}>

      {/* LEFT PANEL */}
      <div style={{width:'320px', flexShrink:0, display:'flex', flexDirection:'column', gap:'12px'}}>

        {/* Stats card */}
        <div className="glass" style={{padding:'16px'}}>
          <div style={{display:'flex', justifyContent:'space-between', marginBottom:'12px'}}>
            {[
              {label:'Solved', val:stats.done, color:'var(--accent)'},
              {label:'Easy',   val:stats.easy, color:'var(--accent-3)'},
              {label:'Med',    val:stats.medium, color:'var(--accent-warn)'},
              {label:'Hard',   val:stats.hard, color:'var(--accent-danger)'},
            ].map(s => (
              <div key={s.label} style={{textAlign:'center'}}>
                <p style={{fontSize:'1.4rem', fontWeight:700, color:s.color, letterSpacing:'-0.03em'}}>{s.val}</p>
                <p style={{fontSize:'0.7rem', color:'var(--text-muted)'}}>{s.label}</p>
              </div>
            ))}
          </div>
          <div style={{height:'4px', borderRadius:'99px', background:'var(--glass)', overflow:'hidden', border:'1px solid var(--glass-border-subtle)'}}>
            <div style={{height:'100%', width:`${pct}%`, background:'linear-gradient(90deg,var(--accent),var(--accent-2))', borderRadius:'99px', transition:'width 0.6s ease'}} />
          </div>
          <p style={{fontSize:'0.72rem', color:'var(--text-muted)', marginTop:'6px', textAlign:'right'}}>{pct}% complete</p>
        </div>

        {/* Search + Add */}
        <div style={{display:'flex', gap:'8px'}}>
          <div style={{position:'relative', flex:1}}>
            <Search size={13} style={{position:'absolute', left:'10px', top:'50%', transform:'translateY(-50%)', color:'var(--text-muted)'}} />
            <input className="input" style={{paddingLeft:'30px', fontSize:'0.82rem'}}
                   placeholder="Search problems…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary" style={{padding:'8px 12px'}} onClick={() => setShowForm(v => !v)}>
            <Plus size={15} />
          </button>
        </div>

        {/* Filters */}
        <div style={{display:'flex', gap:'6px', flexWrap:'wrap'}}>
          {['All','Easy','Medium','Hard'].map(d => (
            <button key={d} onClick={() => setFilterDiff(d)}
              style={{
                fontSize:'0.72rem', padding:'4px 10px', borderRadius:'99px', cursor:'pointer',
                border:`1px solid ${filterDiff===d ? 'var(--accent)' : 'var(--glass-border-subtle)'}`,
                background: filterDiff===d ? 'var(--accent)' : 'var(--glass)',
                color: filterDiff===d ? '#fff' : 'var(--text-muted)',
                fontWeight:500, backdropFilter:'blur(12px)'
              }}>{d}</button>
          ))}
          {['All','todo','in_progress','done'].map(s => (
            <button key={s} onClick={() => setFilterStatus(s)}
              style={{
                fontSize:'0.72rem', padding:'4px 10px', borderRadius:'99px', cursor:'pointer',
                border:`1px solid ${filterStatus===s ? 'var(--accent-2)' : 'var(--glass-border-subtle)'}`,
                background: filterStatus===s ? 'var(--accent-2)' : 'var(--glass)',
                color: filterStatus===s ? '#fff' : 'var(--text-muted)',
                fontWeight:500, backdropFilter:'blur(12px)', textTransform:'capitalize'
              }}>{s === 'in_progress' ? 'Active' : s}</button>
          ))}
        </div>

        {/* Add form */}
        {showForm && (
          <div className="glass-sm scale-in" style={{padding:'14px'}}>
            <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'10px'}}>
              <p style={{fontWeight:600, fontSize:'0.875rem', color:'var(--text)'}}>Add Problem</p>
              <button onClick={() => setShowForm(false)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--text-muted)'}}>
                <X size={14} />
              </button>
            </div>
            <div style={{display:'flex', flexDirection:'column', gap:'8px'}}>
              <div style={{position:'relative'}}>
                <input className="input" style={{fontSize:'0.82rem', paddingRight: fetching ? '36px' : '14px'}}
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
                <input className="input" style={{fontSize:'0.82rem'}} placeholder="Title"
                       value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))} />
              )}
              <div style={{display:'flex', gap:'8px'}}>
                <select className="input" style={{fontSize:'0.82rem'}} value={form.difficulty}
                        onChange={e => setForm(f => ({...f, difficulty: e.target.value}))}>
                  {['Easy','Medium','Hard'].map(d => <option key={d}>{d}</option>)}
                </select>
                <select className="input" style={{fontSize:'0.82rem'}} value={form.status}
                        onChange={e => setForm(f => ({...f, status: e.target.value}))}>
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>
              <div style={{display:'flex', gap:'6px'}}>
                <input className="input" style={{fontSize:'0.82rem'}} placeholder="Add tag…" value={tagInput}
                       onChange={e => setTagInput(e.target.value)}
                       onKeyDown={e => e.key === 'Enter' && addTag()} />
              </div>
              {form.tags.length > 0 && (
                <div style={{display:'flex', flexWrap:'wrap', gap:'4px'}}>
                  {form.tags.map(t => (
                    <span key={t} className="tag-pill" style={{cursor:'pointer'}}
                          onClick={() => setForm(f => ({...f, tags: f.tags.filter(x => x !== t)}))}>
                      {t} <X size={9} />
                    </span>
                  ))}
                </div>
              )}
              <button className="btn btn-primary" style={{width:'100%', justifyContent:'center', fontSize:'0.85rem'}}
                      onClick={createProblem}>
                Add Problem
              </button>
            </div>
          </div>
        )}

        {/* Problem list */}
        <div style={{flex:1, overflowY:'auto', display:'flex', flexDirection:'column', gap:'6px'}}>
          {filtered.length === 0 && (
            <div style={{textAlign:'center', padding:'32px 0', color:'var(--text-muted)', fontSize:'0.875rem'}}>
              No problems found
            </div>
          )}
          {filtered.map(p => {
            const S = STATUS_MAP[p.status] || STATUS_MAP.todo
            const Icon = S.icon
            return (
              <div key={p.id} onClick={() => setSelected(p)}
                   style={{
                     padding:'12px', borderRadius:'12px', cursor:'pointer',
                     background: selected?.id === p.id ? 'var(--accent-light)' : 'var(--glass)',
                     border: `1px solid ${selected?.id === p.id ? 'var(--accent)' : 'var(--glass-border-subtle)'}`,
                     backdropFilter:'blur(16px)', WebkitBackdropFilter:'blur(16px)',
                     transition:'all 0.15s ease',
                   }}
                   className="group">
                <div style={{display:'flex', alignItems:'center', gap:'8px'}}>
                  <Icon size={13} style={{color:S.color, flexShrink:0}} />
                  <p style={{fontSize:'0.82rem', fontWeight:500, flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', color:'var(--text)'}}>
                    {p.title}
                  </p>
                  <span className={`badge ${DIFF_MAP[p.difficulty] || ''}`} style={{fontSize:'0.65rem', padding:'2px 6px'}}>
                    {p.difficulty[0]}
                  </span>
                  <button onClick={e => { e.stopPropagation(); deleteProblem(p.id, p.title) }}
                          style={{background:'none', border:'none', cursor:'pointer', color:'var(--accent-danger)', opacity:0, transition:'opacity 0.1s', padding:'2px'}}
                          onMouseEnter={e => e.currentTarget.style.opacity=1}
                          onMouseLeave={e => e.currentTarget.style.opacity=0}>
                    <Trash2 size={12} />
                  </button>
                </div>
                {p.tags.length > 0 && (
                  <div style={{display:'flex', flexWrap:'wrap', gap:'3px', marginTop:'6px'}}>
                    {p.tags.slice(0,3).map(t => (
                      <span key={t} className="tag-pill" style={{fontSize:'0.62rem', padding:'1px 6px'}}>{t}</span>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* RIGHT PANEL */}
      <div className="glass" style={{flex:1, overflow:'hidden', display:'flex', flexDirection:'column'}}>
        {selected ? (
          <>
            {/* Header */}
            <div style={{padding:'20px 24px', borderBottom:'1px solid var(--glass-border-subtle)'}}>
              <div style={{display:'flex', alignItems:'center', gap:'8px', marginBottom:'6px'}}>
                <span className={`badge ${DIFF_MAP[selected.difficulty] || ''}`}>{selected.difficulty}</span>
                {selected.url && (
                  <a href={selected.url} target="_blank" rel="noopener noreferrer"
                     style={{display:'flex', alignItems:'center', gap:'4px', fontSize:'0.78rem', color:'var(--accent)', textDecoration:'none'}}>
                    <ExternalLink size={11} /> Open in LeetCode
                  </a>
                )}
              </div>
              <h2 style={{fontWeight:700, fontSize:'1.3rem', letterSpacing:'-0.02em', color:'var(--text)'}}>{selected.title}</h2>

              {/* Status buttons */}
              <div style={{display:'flex', gap:'8px', marginTop:'14px'}}>
                {Object.entries(STATUS_MAP).map(([s, { label, icon: Icon, color }]) => (
                  <button key={s} onClick={() => updateStatus(selected.id, s)}
                    style={{
                      display:'flex', alignItems:'center', gap:'5px',
                      padding:'6px 12px', borderRadius:'8px', fontSize:'0.78rem',
                      fontWeight:500, cursor:'pointer', border:'1px solid',
                      transition:'all 0.15s',
                      borderColor: selected.status === s ? color : 'var(--glass-border-subtle)',
                      background: selected.status === s ? `color-mix(in srgb, ${color} 15%, transparent)` : 'var(--glass)',
                      color: selected.status === s ? color : 'var(--text-muted)',
                      backdropFilter:'blur(12px)'
                    }}>
                    <Icon size={12} /> {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tags */}
            {selected.tags.length > 0 && (
              <div style={{padding:'12px 24px', borderBottom:'1px solid var(--glass-border-subtle)', display:'flex', flexWrap:'wrap', gap:'6px'}}>
                {selected.tags.map(t => <span key={t} className="tag-pill"><Tag size={10} />{t}</span>)}
              </div>
            )}

            {/* Notes */}
            <div style={{flex:1, padding:'20px 24px', display:'flex', flexDirection:'column', overflow:'hidden'}}>
              <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'12px'}}>
                <p style={{fontWeight:600, fontSize:'0.9rem', color:'var(--text)'}}>Notes</p>
                <button onClick={() => editNotes ? saveNotes() : setEditNotes(true)}
                        className="btn btn-glass"
                        style={{padding:'5px 12px', fontSize:'0.78rem'}}>
                  {editNotes ? '✓ Save' : 'Edit'}
                </button>
              </div>
              {editNotes ? (
                <textarea className="input" style={{flex:1, resize:'none', fontFamily:'monospace', fontSize:'0.82rem', lineHeight:1.6}}
                          value={selected.notes}
                          onChange={e => setSelected(prev => ({...prev, notes: e.target.value}))} />
              ) : (
                <div style={{
                  flex:1, overflowY:'auto', padding:'14px', borderRadius:'10px',
                  background:'var(--glass)', border:'1px solid var(--glass-border-subtle)',
                  fontFamily:'monospace', fontSize:'0.82rem', lineHeight:1.7,
                  color: selected.notes ? 'var(--text)' : 'var(--text-muted)',
                  whiteSpace:'pre-wrap'
                }}>
                  {selected.notes || 'No notes yet.\n\nClick Edit to add:\n- Your approach\n- Time/space complexity\n- Key insight\n- Edge cases'}
                </div>
              )}
            </div>
          </>
        ) : (
          <div style={{flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'12px', color:'var(--text-muted)'}}>
            <Code2 size={36} style={{opacity:0.4}} />
            <p style={{fontWeight:500}}>Select a problem to view details</p>
            <button className="btn btn-primary" onClick={() => setShowForm(true)}>
              <Plus size={14} /> Add your first problem
            </button>
          </div>
        )}
      </div>
    </div>
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </>
  )
}