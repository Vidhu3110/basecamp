import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { Plus, Trash2, GripVertical, Flag, Calendar, X } from 'lucide-react'

const COLS = [
  { id:'todo',        label:'To Do',       color:'var(--text-muted)' },
  { id:'in_progress', label:'In Progress', color:'var(--accent)' },
  { id:'done',        label:'Done',        color:'var(--accent-3)' },
]
const PRIORITY_COLOR = { high:'var(--accent-danger)', medium:'var(--accent-warn)', low:'var(--accent-3)' }

export default function TodosPage() {
  const toast = useToast()
  const [todos, setTodos] = useState([])
  const [adding, setAdding] = useState(null)
  const [form, setForm] = useState({ title:'', description:'', priority:'medium', due_date:'' })
  const [dragId, setDragId] = useState(null)
  const [dragOver, setDragOver] = useState(null)

  useEffect(() => { api.getTodos().then(setTodos) }, [])

  const byStatus = (s) => todos.filter(t => t.status === s)

  const addTodo = async (status) => {
    if (!form.title.trim()) return
    try {
      const t = await api.createTodo({ ...form, status })
      setTodos(prev => [...prev, t])
      setForm({ title:'', description:'', priority:'medium', due_date:'' })
      setAdding(null)
      toast.success(`Task "${t.title}" added`)
    } catch { toast.error('Failed to add task') }
  }

  const moveTo = async (id, status) => {
    try {
      const t = await api.updateTodo(id, { status })
      setTodos(prev => prev.map(x => x.id === id ? t : x))
      const col = COLS.find(c => c.id === status)
      toast.success(`Moved to ${col?.label}`)
    } catch { toast.error('Failed to move task') }
  }

  const deleteTodo = async (id, title) => {
    try {
      await api.deleteTodo(id)
      setTodos(prev => prev.filter(x => x.id !== id))
      toast.success(`"${title}" deleted`)
    } catch { toast.error('Failed to delete task') }
  }

  const onDrop = (e, status) => {
    e.preventDefault()
    if (dragId) moveTo(dragId, status)
    setDragId(null)
    setDragOver(null)
  }

  return (
    <div className="fade-up">
      <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'20px'}}>
        <h2 style={{fontWeight:700, fontSize:'1.4rem', letterSpacing:'-0.02em', color:'var(--text)'}}>Kanban Board</h2>
        <div style={{display:'flex', gap:'12px'}}>
          {COLS.map(c => (
            <span key={c.id} style={{fontSize:'0.78rem', display:'flex', alignItems:'center', gap:'5px', color:'var(--text-muted)'}}>
              <span style={{width:'7px', height:'7px', borderRadius:'50%', background:c.color, display:'inline-block'}} />
              {byStatus(c.id).length}
            </span>
          ))}
        </div>
      </div>

      <div style={{display:'flex', gap:'12px', overflowX:'auto', paddingBottom:'8px'}}>
        {COLS.map(({ id, label, color }) => (
          <div key={id} className="kanban-col"
               onDragOver={e => { e.preventDefault(); setDragOver(id) }}
               onDragLeave={() => setDragOver(null)}
               onDrop={e => onDrop(e, id)}
               style={{
                 outline: dragOver===id ? `2px solid var(--accent)` : 'none',
                 transition:'outline 0.1s'
               }}>

            {/* Col header */}
            <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'12px'}}>
              <div style={{display:'flex', alignItems:'center', gap:'7px'}}>
                <div style={{width:'8px', height:'8px', borderRadius:'50%', background:color}} />
                <span style={{fontSize:'0.875rem', fontWeight:600, color:'var(--text)'}}>{label}</span>
                <span style={{
                  fontSize:'0.68rem', padding:'1px 7px', borderRadius:'99px',
                  background:'var(--glass)', border:'1px solid var(--glass-border-subtle)',
                  color:'var(--text-muted)'
                }}>{byStatus(id).length}</span>
              </div>
              <button onClick={() => setAdding(id)}
                style={{background:'none', border:'none', cursor:'pointer', color:'var(--text-muted)', padding:'2px',
                        borderRadius:'6px', display:'flex', alignItems:'center', justifyContent:'center',
                        transition:'all 0.1s'}}>
                <Plus size={16} />
              </button>
            </div>

            {/* Add form */}
            {adding === id && (
              <div className="glass-sm scale-in" style={{padding:'12px', marginBottom:'10px'}}>
                <input className="input" style={{fontSize:'0.82rem', marginBottom:'7px'}} placeholder="Task title…"
                       value={form.title} onChange={e => setForm(f => ({...f, title:e.target.value}))}
                       autoFocus onKeyDown={e => e.key==='Enter' && addTodo(id)} />
                <input className="input" style={{fontSize:'0.82rem', marginBottom:'7px'}} placeholder="Description (optional)"
                       value={form.description} onChange={e => setForm(f => ({...f, description:e.target.value}))} />
                <div style={{display:'flex', gap:'6px', marginBottom:'8px'}}>
                  <select className="input" style={{fontSize:'0.78rem'}} value={form.priority}
                          onChange={e => setForm(f => ({...f, priority:e.target.value}))}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                  <input type="date" className="input" style={{fontSize:'0.78rem'}} value={form.due_date}
                         onChange={e => setForm(f => ({...f, due_date:e.target.value}))} />
                </div>
                <div style={{display:'flex', gap:'6px'}}>
                  <button className="btn btn-primary" style={{flex:1, justifyContent:'center', fontSize:'0.8rem', padding:'7px'}}
                          onClick={() => addTodo(id)}>Add</button>
                  <button className="btn btn-glass" style={{padding:'7px 10px'}} onClick={() => setAdding(null)}><X size={13} /></button>
                </div>
              </div>
            )}

            {/* Cards */}
            <div style={{display:'flex', flexDirection:'column', gap:'8px'}}>
              {byStatus(id).map(todo => (
                <div key={todo.id} draggable
                     onDragStart={() => setDragId(todo.id)}
                     onDragEnd={() => { setDragId(null); setDragOver(null) }}
                     style={{
                       padding:'12px', borderRadius:'10px', cursor:'grab',
                       background:'var(--glass-hover)', border:'1px solid var(--glass-border)',
                       backdropFilter:'blur(16px)', WebkitBackdropFilter:'blur(16px)',
                       boxShadow:'0 2px 8px rgba(0,0,0,0.06)',
                       transition:'all 0.15s', opacity: dragId===todo.id ? 0.5 : 1,
                       position:'relative'
                     }}
                     className="group">
                  <div style={{display:'flex', alignItems:'flex-start', gap:'8px'}}>
                    <GripVertical size={13} style={{color:'var(--text-muted-2)', marginTop:'2px', flexShrink:0}} />
                    <div style={{flex:1, minWidth:0}}>
                      <p style={{fontSize:'0.85rem', fontWeight:500, color:'var(--text)', marginBottom:'3px', letterSpacing:'-0.01em'}}>
                        {todo.title}
                      </p>
                      {todo.description && (
                        <p style={{fontSize:'0.75rem', color:'var(--text-muted)', marginBottom:'6px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>
                          {todo.description}
                        </p>
                      )}
                      <div style={{display:'flex', alignItems:'center', gap:'8px'}}>
                        <span style={{display:'flex', alignItems:'center', gap:'3px', fontSize:'0.72rem', color: PRIORITY_COLOR[todo.priority]}}>
                          <Flag size={10} /> {todo.priority}
                        </span>
                        {todo.due_date && (
                          <span style={{display:'flex', alignItems:'center', gap:'3px', fontSize:'0.72rem', color:'var(--text-muted)'}}>
                            <Calendar size={10} />
                            {new Date(todo.due_date).toLocaleDateString('en-IN', {day:'numeric', month:'short'})}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                            onClick={() => deleteTodo(todo.id, todo.title)}
                            title="Delete task"
                            style={{
                              background:'none', border:'none', cursor:'pointer',
                              color:'var(--text-muted)', padding:'4px', flexShrink:0,
                              borderRadius:'6px', display:'flex', alignItems:'center',
                              transition:'color 0.15s',
                            }}
                            onMouseEnter={e => e.currentTarget.style.color='var(--accent-danger)'}
                            onMouseLeave={e => e.currentTarget.style.color='var(--text-muted)'}>
                      <Trash2 size={13} />
                    </button>
                  </div>

                  {/* Move buttons */}
                  <div style={{display:'flex', gap:'4px', marginTop:'8px', paddingTop:'8px', borderTop:'1px solid var(--glass-border-subtle)'}}>
                    {COLS.filter(c => c.id !== id).map(c => (
                      <button key={c.id} onClick={() => moveTo(todo.id, c.id)}
                        style={{
                          flex:1, fontSize:'0.65rem', padding:'4px', borderRadius:'6px',
                          background:'var(--glass)', border:'1px solid var(--glass-border-subtle)',
                          cursor:'pointer', color:c.color, fontWeight:500, transition:'all 0.1s'
                        }}>
                        → {c.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {byStatus(id).length === 0 && adding !== id && (
                <div style={{textAlign:'center', padding:'32px 0', color:'var(--text-muted-2)', fontSize:'0.78rem'}}>
                  Drop here or click +
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
