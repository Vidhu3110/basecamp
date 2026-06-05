import { useEffect, useState, useCallback } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { 
  Plus, Trash2, GripVertical, Flag, Calendar, X, 
  CheckCircle2, Search, Filter, ListTodo, Edit2, 
  Circle, PlayCircle, AlertCircle
} from 'lucide-react'

const COLS = [
  { id: 'todo',        label: 'To Do',       color: '#3b82f6', icon: Circle },
  { id: 'in_progress', label: 'In Progress', color: '#f59e0b', icon: PlayCircle },
  { id: 'done',        label: 'Done',        color: '#10b981', icon: CheckCircle2 },
]

const PRIORITY_STYLE = {
  high: { bg: 'rgba(239, 68, 68, 0.12)', text: 'var(--accent-danger)', border: '1px solid rgba(239, 68, 68, 0.2)' },
  medium: { bg: 'rgba(245, 158, 11, 0.12)', text: 'var(--accent-warn)', border: '1px solid rgba(245, 158, 11, 0.2)' },
  low: { bg: 'rgba(59, 130, 246, 0.12)', text: '#3b82f6', border: '1px solid rgba(59, 130, 246, 0.2)' }
}

const COL_OVER_BG = {
  todo: 'rgba(59, 130, 246, 0.06)',
  in_progress: 'rgba(245, 158, 11, 0.06)',
  done: 'rgba(16, 185, 129, 0.06)'
}

const COL_OVER_BORDER = {
  todo: 'rgba(59, 130, 246, 0.35)',
  in_progress: 'rgba(245, 158, 11, 0.35)',
  done: 'rgba(16, 185, 129, 0.35)'
}

// Markdown checklist parsing helper
const parseChecklist = (desc) => {
  if (!desc) return []
  const lines = desc.split('\n')
  const checklist = []
  lines.forEach((line, index) => {
    const match = line.match(/^([*\-]\s+\[([ xX])\]\s+)(.*)$/)
    if (match) {
      checklist.push({
        lineIndex: index,
        rawPrefix: match[1],
        checked: match[2].toLowerCase() === 'x',
        text: match[3].trim()
      })
    }
  })
  return checklist
}

// Overdue check helper
const isOverdue = (dateString, status) => {
  if (!dateString || status === 'done') return false
  try {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const dueDate = new Date(dateString)
    dueDate.setHours(0, 0, 0, 0)
    return dueDate < today
  } catch {
    return false
  }
}

export default function TodosPage() {
  const toast = useToast()
  const [todos, setTodos] = useState([])
  const [adding, setAdding] = useState(null)
  const [form, setForm] = useState({ title: '', description: '', priority: 'medium', due_date: '' })
  const [dragId, setDragId] = useState(null)
  const [dragOver, setDragOver] = useState(null)

  // Search & Filter state
  const [search, setSearch] = useState('')
  const [filterPriority, setFilterPriority] = useState('all')

  // Editing state
  const [editingTodo, setEditingTodo] = useState(null)
  const [editForm, setEditForm] = useState({ title: '', description: '', priority: 'medium', due_date: '' })

  useEffect(() => { 
    api.getTodos().then(setTodos) 
  }, [])

  const filteredTodos = todos.filter(t => {
    const matchesSearch = !search || 
      t.title.toLowerCase().includes(search.toLowerCase()) || 
      (t.description || '').toLowerCase().includes(search.toLowerCase())
    const matchesPriority = filterPriority === 'all' || t.priority === filterPriority
    return matchesSearch && matchesPriority
  })

  const byStatus = (s) => filteredTodos.filter(t => t.status === s)

  const addTodo = async (status) => {
    if (!form.title.trim()) return
    try {
      const t = await api.createTodo({ ...form, status })
      setTodos(prev => [...prev, t])
      setForm({ title: '', description: '', priority: 'medium', due_date: '' })
      setAdding(null)
      toast.success(`Task "${t.title}" added`)
    } catch { 
      toast.error('Failed to add task') 
    }
  }

  const moveTo = async (id, status) => {
    try {
      const t = await api.updateTodo(id, { status })
      setTodos(prev => prev.map(x => x.id === id ? t : x))
      const col = COLS.find(c => c.id === status)
      toast.success(`Moved to ${col?.label}`)
    } catch { 
      toast.error('Failed to move task') 
    }
  }

  const deleteTodo = async (id, title) => {
    try {
      await api.deleteTodo(id)
      setTodos(prev => prev.filter(x => x.id !== id))
      toast.success(`"${title}" deleted`)
    } catch { 
      toast.error('Failed to delete task') 
    }
  }

  const onDrop = (e, status) => {
    e.preventDefault()
    if (dragId) moveTo(dragId, status)
    setDragId(null)
    setDragOver(null)
  }

  // Toggle checklist items in description
  const toggleChecklistItem = async (todo, itemIndex) => {
    const lines = (todo.description || '').split('\n')
    const checklist = parseChecklist(todo.description)
    const item = checklist[itemIndex]
    if (!item) return
    
    const newChecked = !item.checked
    const newPrefix = item.rawPrefix.replace(item.checked ? 'x' : ' ', newChecked ? 'x' : ' ')
    lines[item.lineIndex] = `${newPrefix}${item.text}`
    
    const newDescription = lines.join('\n')
    try {
      const updated = await api.updateTodo(todo.id, { description: newDescription })
      setTodos(prev => prev.map(x => x.id === todo.id ? updated : x))
    } catch {
      toast.error('Failed to update checklist')
    }
  }

  const openEditModal = (todo) => {
    setEditingTodo(todo)
    setEditForm({
      title: todo.title || '',
      description: todo.description || '',
      priority: todo.priority || 'medium',
      due_date: todo.due_date || ''
    })
  }

  const saveEdit = async () => {
    if (!editForm.title.trim()) return
    try {
      const updated = await api.updateTodo(editingTodo.id, editForm)
      setTodos(prev => prev.map(x => x.id === editingTodo.id ? updated : x))
      setEditingTodo(null)
      toast.success('Task updated')
    } catch {
      toast.error('Failed to update task')
    }
  }

  // Calculate statistics
  const totalTasks = todos.length
  const completedTasks = todos.filter(t => t.status === 'done').length
  const percentComplete = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

  return (
    <div className="fade-in space-y-6">
      
      {/* Header and Statistics */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">Kanban Board</h2>
          <p className="text-xs text-foreground-muted mt-0.5">Organize, track, and complete your workspace tasks.</p>
        </div>
        
        {/* Simple Column Counts */}
        <div className="flex gap-4">
          {COLS.map(c => (
            <span key={c.id} className="text-xs flex items-center gap-1.5 text-foreground-muted font-medium">
              <span className="w-2 h-2 rounded-full" style={{ background: c.color }} />
              {c.label}: <strong className="text-foreground">{todos.filter(t => t.status === c.id).length}</strong>
            </span>
          ))}
        </div>
      </div>

      {/* Completion Progress Bar */}
      <div className="glass-sm p-4 rounded-2xl flex flex-col gap-2 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        <div className="flex justify-between items-center text-xs font-semibold">
          <span className="text-foreground-muted flex items-center gap-1.5">
            <CheckCircle2 size={13} className="text-emerald-500" />
            Board Completion
          </span>
          <span className="text-foreground font-mono">{completedTasks}/{totalTasks} tasks ({percentComplete}%)</span>
        </div>
        <div className="w-full bg-black/15 dark:bg-white/5 h-2 rounded-full overflow-hidden relative">
          <div 
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${percentComplete}%`,
              background: 'linear-gradient(90deg, var(--accent), var(--accent-3))',
              boxShadow: '0 0 10px var(--accent-glow)'
            }}
          />
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
          <input 
            className="input pl-8.5 py-1.5 w-full text-xs" 
            placeholder="Search tasks by title or details..." 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
          />
          {search && (
            <button 
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 bg-transparent border-0 text-foreground-muted hover:text-foreground cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="flex gap-2 w-full sm:w-auto justify-end">
          <div className="flex items-center gap-1.5 bg-glass border border-glass-border-subtle rounded-xl px-3 py-1 text-xs">
            <Filter size={11} className="text-foreground-muted" />
            <select 
              value={filterPriority} 
              onChange={e => setFilterPriority(e.target.value)}
              className="bg-transparent border-none outline-none text-foreground font-semibold cursor-pointer text-xs"
            >
              <option value="all">All Priorities</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
          </div>
        </div>
      </div>

      {/* Columns Board */}
      <div className="flex flex-col md:flex-row gap-4 overflow-x-auto pb-4 items-start w-full">
        {COLS.map(({ id, label, color, icon: Icon }) => {
          const colTodos = byStatus(id)
          return (
            <div key={id} 
                 onDragOver={e => { e.preventDefault(); setDragOver(id) }}
                 onDragLeave={() => setDragOver(null)}
                 onDrop={e => onDrop(e, id)}
                 className="flex-1 w-full min-w-[280px] md:max-w-[380px]"
                 style={{
                   background: dragOver === id ? COL_OVER_BG[id] : 'var(--glass)',
                   border: `1.5px solid ${dragOver === id ? COL_OVER_BORDER[id] : 'var(--glass-border-subtle)'}`,
                   borderRadius: '20px',
                   padding: '16px',
                   display: 'flex',
                   flexDirection: 'column',
                   gap: '12px',
                   transition: 'all 0.2s ease',
                   height: 'fit-content',
                   boxShadow: '0 4px 24px rgba(0,0,0,0.02)'
                 }}>

              {/* Column Header */}
              <div className="flex items-center justify-between pb-1 border-b border-glass-border-subtle" style={{ paddingBottom: '10px' }}>
                <div className="flex items-center gap-2">
                  <Icon size={14} style={{ color }} />
                  <span className="text-xs font-bold text-foreground uppercase tracking-wider">{label}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-glass border border-glass-border-subtle text-foreground-muted font-mono">
                    {colTodos.length}
                  </span>
                </div>
                <button 
                  onClick={() => setAdding(id)}
                  className="p-1 rounded-lg text-foreground-muted hover:bg-glass-hover hover:text-foreground border-0 bg-transparent cursor-pointer flex items-center justify-center transition-colors"
                  title={`Add task to ${label}`}
                >
                  <Plus size={14} />
                </button>
              </div>

              {/* Add Task Inline Card Form */}
              {adding === id && (
                <div className="glass-sm scale-in p-4 rounded-xl flex flex-col gap-3 shadow-[0_4px_16px_rgba(0,0,0,0.05)] border border-glass-border">
                  <input 
                    className="input w-full text-xs py-1.5 px-2.5" 
                    placeholder="Task title…"
                    value={form.title} 
                    onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                    autoFocus 
                    onKeyDown={e => e.key === 'Enter' && addTodo(id)} 
                  />
                  <input 
                    className="input w-full text-xs py-1.5 px-2.5" 
                    placeholder="Description (optional)"
                    value={form.description} 
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))} 
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select 
                      className="input text-xs py-1.5 px-2" 
                      value={form.priority}
                      onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                    <input 
                      type="date" 
                      className="input text-xs py-1 px-2" 
                      value={form.due_date}
                      onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} 
                    />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button 
                      className="btn btn-primary flex-1 justify-center text-xs py-1.5 px-3 rounded-lg font-semibold"
                      onClick={() => addTodo(id)}
                    >
                      Add Task
                    </button>
                    <button 
                      className="btn btn-glass px-2.5 py-1.5 rounded-lg" 
                      onClick={() => setAdding(null)}
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>
              )}

              {/* Task Cards Stack */}
              <div className="flex flex-col gap-2.5">
                {colTodos.map(todo => {
                  const pStyle = PRIORITY_STYLE[todo.priority] || PRIORITY_STYLE.medium
                  const overdue = isOverdue(todo.due_date, todo.status)
                  const checklist = parseChecklist(todo.description)
                  const completedChecklist = checklist.filter(c => c.checked).length

                  return (
                    <div 
                      key={todo.id} 
                      draggable
                      onDragStart={() => setDragId(todo.id)}
                      onDragEnd={() => { setDragId(null); setDragOver(null) }}
                      onClick={() => openEditModal(todo)}
                      className="group p-3.5 rounded-xl cursor-grab bg-glass border border-glass-border-subtle hover:border-glass-border hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 relative"
                      style={{
                        background: 'var(--glass-hover)',
                        opacity: dragId === todo.id ? 0.4 : 1,
                      }}
                    >
                      <div className="flex items-start gap-2.5">
                        {/* Drag Handle */}
                        <div className="text-foreground-muted opacity-40 group-hover:opacity-100 transition-opacity cursor-grab mt-1 shrink-0">
                          <GripVertical size={12} />
                        </div>
                        
                        {/* Content */}
                        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                          <p 
                            className={`text-xs font-semibold text-foreground leading-tight tracking-tight ${todo.status === 'done' ? 'line-through opacity-50' : ''}`}
                          >
                            {todo.title}
                          </p>
                          
                          {todo.description && !checklist.length && (
                            <p className="text-[10.5px] text-foreground-muted leading-relaxed line-clamp-2">
                              {todo.description}
                            </p>
                          )}

                          {/* Interactive Checklist inside card */}
                          {checklist.length > 0 && (
                            <div className="flex flex-col gap-1 mt-1 pt-1.5 border-t border-glass-border-subtle">
                              {checklist.map((item, idx) => (
                                <div 
                                  key={idx} 
                                  className="flex items-start gap-1.5 cursor-pointer text-[10.5px] text-foreground-muted hover:text-foreground select-none"
                                  onClick={(e) => { e.stopPropagation(); toggleChecklistItem(todo, idx); }}
                                >
                                  <input 
                                    type="checkbox" 
                                    checked={item.checked} 
                                    readOnly
                                    className="rounded border-glass-border-subtle text-accent focus:ring-0 w-3 h-3 mt-0.5 shrink-0"
                                  />
                                  <span className={item.checked ? "line-through opacity-50 truncate" : "truncate"}>{item.text}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Metadata Tags */}
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            {/* Priority Badge */}
                            <span 
                              className="flex items-center gap-0.5 text-[8.5px] px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider"
                              style={{
                                background: pStyle.bg,
                                color: pStyle.text,
                                border: pStyle.border
                              }}
                            >
                              <Flag size={8} />
                              {todo.priority}
                            </span>

                            {/* Checklist count badge */}
                            {checklist.length > 0 && (
                              <span className="flex items-center gap-0.5 text-[8.5px] px-1.5 py-0.5 rounded-md font-mono bg-glass border border-glass-border-subtle text-foreground-muted font-bold">
                                <ListTodo size={8} />
                                {completedChecklist}/{checklist.length}
                              </span>
                            )}

                            {/* Due Date */}
                            {todo.due_date && (
                              <span 
                                className="flex items-center gap-0.5 text-[8.5px] px-1.5 py-0.5 rounded-md font-bold"
                                style={{
                                  background: overdue ? 'rgba(239, 68, 68, 0.15)' : 'var(--glass)',
                                  color: overdue ? 'var(--accent-danger)' : 'var(--text-muted)',
                                  border: overdue ? '1px solid rgba(239, 68, 68, 0.25)' : '1px solid var(--glass-border-subtle)'
                                }}
                              >
                                <Calendar size={8} />
                                {new Date(todo.due_date).toLocaleDateString('en-IN', {day:'numeric', month:'short'})}
                                {overdue && ' (Overdue)'}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Delete Button */}
                        <button
                          onClick={e => { e.stopPropagation(); deleteTodo(todo.id, todo.title); }}
                          title="Delete task"
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-1 bg-transparent border-0 cursor-pointer text-foreground-muted hover:text-red-500 rounded-md shrink-0 flex items-center justify-center"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>

                      {/* Move buttons (only visible on hover for accessibility/ease of use) */}
                      <div 
                        className="opacity-0 group-hover:opacity-100 flex gap-1 mt-2.5 pt-2.5 border-t border-glass-border-subtle transition-opacity duration-200"
                        onClick={e => e.stopPropagation()}
                      >
                        {COLS.filter(c => c.id !== id).map(c => (
                          <button 
                            key={c.id} 
                            onClick={() => moveTo(todo.id, c.id)}
                            className="flex-1 text-[9px] py-0.5 rounded-md bg-glass border border-glass-border-subtle cursor-pointer hover:bg-glass-hover hover:scale-[1.02] active:scale-95 transition-all font-semibold"
                            style={{ color: c.color }}
                          >
                            → {c.label.split(' ')[0]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                })}

                {/* Empty State Column */}
                {colTodos.length === 0 && adding !== id && (
                  <div className="text-center py-8 text-[11px] text-foreground-muted opacity-40 select-none border border-dashed border-glass-border-subtle rounded-xl">
                    Drop here or click +
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Glassmorphic Edit Modal */}
      {editingTodo && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div 
            className="w-full max-w-md rounded-2xl p-6 shadow-2xl scale-in"
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--glass-border)',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.3)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-glass-border-subtle">
              <h3 className="text-xs font-bold text-foreground flex items-center gap-2">
                <Edit2 size={13} className="text-accent" />
                Edit Task Details
              </h3>
              <button 
                className="p-1 rounded-lg text-foreground-muted hover:bg-glass-hover hover:text-foreground border-0 bg-transparent cursor-pointer flex items-center justify-center"
                onClick={() => setEditingTodo(null)}
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <div>
                <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1">Title</label>
                <input 
                  className="input w-full text-xs" 
                  value={editForm.title} 
                  onChange={e => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Task title..."
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1">
                  Description (Supports Checklist e.g. - [ ] subtask)
                </label>
                <textarea 
                  className="input w-full min-h-[100px] py-2 px-3 resize-y font-sans text-xs leading-relaxed" 
                  value={editForm.description} 
                  onChange={e => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Details, instructions, or checklist..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1">Priority</label>
                  <select 
                    className="input w-full text-xs" 
                    value={editForm.priority}
                    onChange={e => setEditForm(prev => ({ ...prev, priority: e.target.value }))}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1">Due Date</label>
                  <input 
                    type="date" 
                    className="input w-full text-xs" 
                    value={editForm.due_date}
                    onChange={e => setEditForm(prev => ({ ...prev, due_date: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end mt-6 pt-3 border-t border-glass-border-subtle">
              <button 
                className="btn btn-secondary py-2 px-4 text-xs font-semibold rounded-xl"
                onClick={() => setEditingTodo(null)}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary py-2 px-5 text-xs font-semibold rounded-xl"
                onClick={saveEdit}
                disabled={!editForm.title.trim()}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
      
    </div>
  )
}
