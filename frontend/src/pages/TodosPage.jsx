import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { 
  Plus, Trash2, GripVertical, Flag, Calendar, X, 
  CheckCircle2, Search, Filter, ListTodo, Edit2,
  Circle, PlayCircle, BellRing, Clock, AlertTriangle, ChevronRight, Check
} from 'lucide-react'

const COLS = [
  { id: 'todo',        label: 'To Do',       color: '#3b82f6', icon: Circle, bgGlow: 'rgba(59, 130, 246, 0.05)', borderGlow: 'rgba(59, 130, 246, 0.25)' },
  { id: 'in_progress', label: 'In Progress', color: '#f59e0b', icon: PlayCircle, bgGlow: 'rgba(245, 158, 11, 0.05)', borderGlow: 'rgba(245, 158, 11, 0.25)' },
  { id: 'done',        label: 'Done',        color: '#10b981', icon: CheckCircle2, bgGlow: 'rgba(16, 185, 129, 0.05)', borderGlow: 'rgba(16, 185, 129, 0.25)' },
]

const PRIORITY_META = {
  high: { label: 'High Priority', color: '#f43f5e', bg: 'rgba(244, 63, 94, 0.08)', border: 'rgba(244, 63, 94, 0.22)', text: '#f43f5e' },
  medium: { label: 'Medium Priority', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.08)', border: 'rgba(245, 158, 11, 0.22)', text: '#f59e0b' },
  low: { label: 'Low Priority', color: '#10b981', bg: 'rgba(16, 185, 129, 0.08)', border: 'rgba(16, 185, 129, 0.22)', text: '#10b981' }
}

// Helper to parse markdown-style checklists: - [ ] Task name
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

// Due date helper methods
const isOverdue = (dateString, status) => {
  if (!dateString || status === 'done') return false
  try {
    return new Date(dateString) < new Date()
  } catch {
    return false
  }
}

const isDueSoon = (dateString, status) => {
  if (!dateString || status === 'done') return false
  try {
    const diff = new Date(dateString) - new Date()
    return diff > 0 && diff < 24 * 60 * 60 * 1000 // next 24 hours
  } catch {
    return false
  }
}

// Relative time countdown helper
const getRelativeTime = (dateStr) => {
  if (!dateStr) return ''
  try {
    const diffMs = new Date(dateStr) - new Date()
    const overdue = diffMs < 0
    const absDiff = Math.abs(diffMs)
    const diffHrs = Math.floor(absDiff / (60 * 60 * 1000))
    const diffMins = Math.floor((absDiff % (60 * 60 * 1000)) / (60 * 1000))
    const diffDays = Math.floor(absDiff / (24 * 60 * 60 * 1000))
    
    if (diffDays > 0) {
      return overdue ? `${diffDays}d ago` : `in ${diffDays}d`
    }
    if (diffHrs > 0) {
      return overdue ? `${diffHrs}h ago` : `in ${diffHrs}h`
    }
    return overdue ? `${diffMins}m ago` : `in ${diffMins}m`
  } catch {
    return ''
  }
}

const formatReminderDate = (dateStr) => {
  if (!dateStr) return ''
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  } catch {
    return dateStr
  }
}

export default function TodosPage() {
  const toast = useToast()
  const [todos, setTodos] = useState([])
  const [adding, setAdding] = useState(null)
  const [form, setForm] = useState({ title: '', description: '', priority: 'medium', due_date: '' })
  const [dragId, setDragId] = useState(null)
  const [dragOver, setDragOver] = useState(null)

  // Filtering states
  const [search, setSearch] = useState('')
  const [filterPriority, setFilterPriority] = useState('all')
  const [showRemindersPanel, setShowRemindersPanel] = useState(true)

  // Editing state
  const [editingTodo, setEditingTodo] = useState(null)
  const [editForm, setEditForm] = useState({ title: '', description: '', priority: 'medium', due_date: '' })

  useEffect(() => {
    api.getTodos().then(setTodos)
  }, [])

  // Filter tasks based on search string and priority selection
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

  // Toggle checklist subitems directly inside task card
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

  // Statistics Computations
  const totalTasks = todos.length
  const completedTasks = todos.filter(t => t.status === 'done').length
  const percentComplete = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

  const activeReminders = todos
    .filter(t => t.status !== 'done' && t.due_date)
    .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))

  const overdueCount = activeReminders.filter(t => isOverdue(t.due_date, t.status)).length
  const dueSoonCount = activeReminders.filter(t => isDueSoon(t.due_date, t.status)).length
  const totalAlerts = overdueCount + dueSoonCount

  // Counts of non-completed items by priority
  const highCount = todos.filter(t => t.priority === 'high' && t.status !== 'done').length
  const mediumCount = todos.filter(t => t.priority === 'medium' && t.status !== 'done').length
  const lowCount = todos.filter(t => t.priority === 'low' && t.status !== 'done').length

  const handlePriorityFilterToggle = (p) => {
    setFilterPriority(prev => prev === p ? 'all' : p)
  }

  return (
    <div className="page-enter mx-auto flex max-w-[1400px] flex-col gap-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Workspace Kanban</h1>
          <p className="text-zinc-400 text-sm">Organize projects, assign deadlines, and manage task workflows</p>
        </div>
        
        {/* Header Action Buttons */}
        <div className="flex items-center gap-2">
          {/* Toggling reminders panel */}
          <button 
            onClick={() => setShowRemindersPanel(!showRemindersPanel)} 
            className={`btn text-xs py-2 px-4 rounded-xl font-bold flex items-center gap-2.5 transition-all border
              ${showRemindersPanel 
                ? 'bg-accent-light text-[var(--accent)] border-[var(--accent)]/30 ring-1 ring-[var(--accent)]/10' 
                : 'bg-[var(--glass)] text-foreground-muted border-border/40 hover:bg-[var(--glass-hover)]'}`}
          >
            <BellRing size={14} className={totalAlerts > 0 ? "animate-bounce text-amber-500" : ""} />
            <span>Reminders & Priority Hub</span>
            {totalAlerts > 0 && (
              <span className="h-4 min-w-[16px] px-1 rounded-full bg-red-500 text-[9px] font-black text-white flex items-center justify-center">
                {totalAlerts}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Statistics and Filtering Overview Bar */}
      <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr] gap-5">
        {/* Completion Progress Bar widget */}
        <div className="card p-4 rounded-2xl flex flex-col gap-3.5 bg-[var(--glass)] border border-border/40 shadow-sm">
          <div className="flex justify-between items-center text-xs font-bold">
            <span className="text-foreground-muted flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              Sprint Progress
            </span>
            <span className="text-foreground font-mono text-xs">
              {completedTasks} / {totalTasks} Tasks completed ({percentComplete}%)
            </span>
          </div>
          <div className="w-full bg-black/15 dark:bg-white/5 h-2.5 rounded-full overflow-hidden relative">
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

        {/* Quick Columns Count Summary */}
        <div className="card p-4 rounded-2xl flex items-center justify-between bg-[var(--glass)] border border-border/40 shadow-sm px-6">
          {COLS.map(c => {
            const count = todos.filter(t => t.status === c.id).length
            return (
              <div key={c.id} className="flex flex-col items-center gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-foreground-muted flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full border border-white/5" style={{ background: c.color }} />
                  {c.label}
                </span>
                <span className="text-xl font-bold text-foreground tracking-tight font-mono">{count}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Main Board Workspace Grid */}
      <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
        
        {/* Left Section: Columns & Filtering */}
        <div className="flex-1 w-full flex flex-col gap-5 min-w-0">
          
          {/* Internal Filters Bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
              <input 
                className="input pl-9 w-full text-xs" 
                placeholder="Search tasks, descriptions, checklists..." 
                value={search} 
                onChange={e => setSearch(e.target.value)} 
              />
              {search && (
                <button 
                  onClick={() => setSearch('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-0.5 bg-transparent border-0 text-foreground-muted hover:text-foreground cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex gap-2.5 w-full sm:w-auto justify-end">
              <div className="flex items-center gap-2 bg-[var(--glass)] border border-border/30 rounded-xl px-3 py-1.5 text-xs text-foreground-muted">
                <Filter size={12} className="text-foreground-muted" />
                <span className="font-bold">Priority:</span>
                <select 
                  value={filterPriority} 
                  onChange={e => setFilterPriority(e.target.value)}
                  className="bg-transparent border-none outline-none text-foreground font-semibold cursor-pointer text-xs focus:ring-0"
                >
                  <option value="all">All Priorities</option>
                  <option value="high">High Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="low">Low Priority</option>
                </select>
              </div>
            </div>
          </div>

          {/* Kanban Columns Flex container */}
          <div className="flex flex-col md:flex-row gap-5 items-start w-full overflow-x-auto pb-4">
            {COLS.map(({ id, label, color, icon: Icon, bgGlow, borderGlow }) => {
              const colTodos = byStatus(id)
              const isOver = dragOver === id
              
              return (
                <div 
                  key={id} 
                  onDragOver={e => { e.preventDefault(); setDragOver(id) }}
                  onDragLeave={() => setDragOver(null)}
                  onDrop={e => onDrop(e, id)}
                  className="flex-1 w-full min-w-[280px] md:max-w-[400px] flex flex-col gap-4 rounded-3xl p-4 transition-all duration-300 bg-background/40 border border-border/40"
                  style={{
                    backgroundColor: isOver ? bgGlow : undefined,
                    borderColor: isOver ? borderGlow : undefined,
                    boxShadow: isOver ? `0 0 20px ${bgGlow}` : undefined,
                  }}
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between pb-3.5 border-b border-border/30">
                    <div className="flex items-center gap-2">
                      <Icon size={15} style={{ color }} />
                      <span className="text-xs font-black text-foreground uppercase tracking-widest">{label}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-glass border border-glass-border-subtle text-foreground-muted font-mono">
                        {colTodos.length}
                      </span>
                    </div>
                    <button 
                      onClick={() => setAdding(id)}
                      className="p-1 rounded-lg text-foreground-muted hover:bg-accent-light hover:text-[var(--accent)] border border-transparent bg-transparent cursor-pointer flex items-center justify-center transition-all"
                      title={`Add task to ${label}`}
                    >
                      <Plus size={15} />
                    </button>
                  </div>

                  {/* Inline Form to add tasks to this column */}
                  {adding === id && (
                    <div className="card scale-in p-4 rounded-2xl flex flex-col gap-3 border border-[var(--accent)]/45 bg-accent-light/10 shadow-lg relative overflow-hidden">
                      <div className="absolute top-0 right-0 h-16 w-16 rounded-full bg-[var(--accent-glow)] blur-xl pointer-events-none opacity-40" />
                      <input 
                        className="input w-full text-xs" 
                        placeholder="Task title…"
                        value={form.title} 
                        onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                        autoFocus 
                        onKeyDown={e => e.key === 'Enter' && addTodo(id)} 
                      />
                      <input 
                        className="input w-full text-xs" 
                        placeholder="Description / Checklist..."
                        value={form.description} 
                        onChange={e => setForm(f => ({ ...f, description: e.target.value }))} 
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select 
                          className="input text-xs py-1.5 px-2" 
                          value={form.priority}
                          onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                        >
                          <option value="low">Low Priority</option>
                          <option value="medium">Medium Priority</option>
                          <option value="high">High Priority</option>
                        </select>
                        <input 
                          type="datetime-local" 
                          className="input text-[10px] py-1 px-2" 
                          value={form.due_date}
                          onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} 
                        />
                      </div>
                      <div className="flex gap-2 pt-1 z-10">
                        <button 
                          className="btn btn-primary flex-1 justify-center text-xs py-1.5 px-3 rounded-xl font-bold"
                          onClick={() => addTodo(id)}
                        >
                          Save Task
                        </button>
                        <button 
                          className="btn btn-secondary px-2.5 py-1.5 rounded-xl border-border/40" 
                          onClick={() => setAdding(null)}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Task Card lists */}
                  <div className="flex flex-col gap-3 min-h-[300px]">
                    {colTodos.map(todo => {
                      const pMeta = PRIORITY_META[todo.priority] || PRIORITY_META.medium
                      const overdue = isOverdue(todo.due_date, todo.status)
                      const dueSoon = isDueSoon(todo.due_date, todo.status)
                      const checklist = parseChecklist(todo.description)
                      const completedCount = checklist.filter(c => c.checked).length

                      return (
                        <div 
                          key={todo.id} 
                          draggable
                          onDragStart={() => setDragId(todo.id)}
                          onDragEnd={() => { setDragId(null); setDragOver(null) }}
                          onClick={() => openEditModal(todo)}
                          className="group relative flex flex-col gap-2.5 p-4 rounded-2xl cursor-grab bg-[var(--surface)] border border-border/30 hover:border-border-strong hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300"
                          style={{
                            opacity: dragId === todo.id ? 0.35 : 1,
                            borderLeft: `4px solid ${pMeta.color}`,
                          }}
                        >
                          {/* Card Content Row */}
                          <div className="flex items-start gap-2">
                            {/* Drag handle dots */}
                            <div className="text-foreground-muted/40 group-hover:text-foreground-muted transition-colors cursor-grab mt-1 shrink-0">
                              <GripVertical size={13} />
                            </div>

                            <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                              {/* Task title */}
                              <h4 className={`text-xs font-bold text-foreground leading-snug tracking-tight truncate ${todo.status === 'done' ? 'line-through opacity-45' : ''}`}>
                                {todo.title}
                              </h4>

                              {/* Plain description preview (only if not checklist) */}
                              {todo.description && !checklist.length && (
                                <p className="text-[10px] text-foreground-muted leading-relaxed line-clamp-2">
                                  {todo.description}
                                </p>
                              )}

                              {/* Interactive checklist subtask previews */}
                              {checklist.length > 0 && (
                                <div className="flex flex-col gap-1 mt-1 pt-1.5 border-t border-border/20">
                                  {checklist.map((item, idx) => (
                                    <div 
                                      key={idx} 
                                      className="flex items-start gap-2 cursor-pointer text-[10px] text-foreground-muted hover:text-foreground select-none"
                                      onClick={(e) => { e.stopPropagation(); toggleChecklistItem(todo, idx); }}
                                    >
                                      <div className={`w-3.5 h-3.5 rounded border border-border shrink-0 flex items-center justify-center transition-all ${item.checked ? 'bg-[var(--accent)] border-transparent text-[#00111c]' : 'bg-background hover:border-border-strong'}`}>
                                        {item.checked && <Check size={10} strokeWidth={3} />}
                                      </div>
                                      <span className={`truncate ${item.checked ? 'line-through opacity-45' : ''}`}>
                                        {item.text}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Card Metadata tags row */}
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                {/* Priority badge */}
                                <span 
                                  className="text-[8px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-md border"
                                  style={{
                                    backgroundColor: pMeta.bg,
                                    borderColor: pMeta.border,
                                    color: pMeta.text
                                  }}
                                >
                                  {todo.priority}
                                </span>

                                {/* Checklist metrics counter */}
                                {checklist.length > 0 && (
                                  <span className="flex items-center gap-0.5 text-[8.5px] px-1.5 py-0.5 rounded-md font-mono bg-glass border border-glass-border-subtle text-foreground-muted font-semibold">
                                    <ListTodo size={9} />
                                    {completedCount}/{checklist.length}
                                  </span>
                                )}

                                {/* Due reminder badge */}
                                {todo.due_date && (
                                  <span 
                                    className={`flex items-center gap-1 text-[8.5px] font-bold px-1.5 py-0.5 rounded-md border
                                      ${overdue ? 'bg-red-500/10 border-red-500/20 text-red-500' 
                                        : dueSoon ? 'bg-amber-500/10 border-amber-500/20 text-amber-500 animate-pulse' 
                                        : 'bg-glass border-glass-border-subtle text-foreground-muted'}`}
                                  >
                                    <Clock size={9} />
                                    <span>{getRelativeTime(todo.due_date)}</span>
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Card action controls (Delete) */}
                            <button 
                              onClick={(e) => { e.stopPropagation(); deleteTodo(todo.id, todo.title); }}
                              className="opacity-0 group-hover:opacity-100 p-1 bg-transparent border-0 cursor-pointer text-foreground-muted hover:text-red-500 transition-opacity rounded-md shrink-0 flex items-center justify-center"
                              title="Delete task"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>

                          {/* Quick movement controls appearing on hover */}
                          <div 
                            className="opacity-0 group-hover:opacity-100 flex gap-1 mt-2 pt-2 border-t border-border/20 transition-opacity duration-200"
                            onClick={e => e.stopPropagation()}
                          >
                            {COLS.filter(c => c.id !== id).map(c => (
                              <button 
                                key={c.id} 
                                onClick={() => moveTo(todo.id, c.id)}
                                className="flex-1 text-[9px] py-0.5 rounded-md bg-glass border border-glass-border-subtle cursor-pointer hover:bg-glass-hover hover:scale-[1.01] transition-all font-bold"
                                style={{ color: c.color }}
                              >
                                {c.label.split(' ')[0]}
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    })}

                    {/* Column Empty State */}
                    {colTodos.length === 0 && adding !== id && (
                      <div className="text-center py-10 text-[11px] text-foreground-muted opacity-40 select-none border border-dashed border-border/40 rounded-2xl flex flex-col items-center justify-center gap-1.5">
                        <span className="font-medium">No tasks in column</span>
                        <span className="text-[9px]">Drop a card or click "+"</span>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right Section: Separate Reminders and Priorities Panel */}
        {showRemindersPanel && (
          <aside className="w-full lg:w-[320px] shrink-0 flex flex-col gap-5 bg-[var(--glass)] border border-border/40 p-5 rounded-3xl backdrop-blur-2xl shadow-xl relative overflow-hidden transition-all duration-300">
            {/* Header info */}
            <div className="flex items-center justify-between border-b border-border/30 pb-3">
              <div className="flex items-center gap-2 text-foreground">
                <BellRing size={16} className="text-[var(--accent)]" />
                <h3 className="text-xs font-black uppercase tracking-wider">Reminders & Priorities</h3>
              </div>
              <button 
                onClick={() => setShowRemindersPanel(false)}
                className="p-1 rounded-lg text-foreground-muted hover:bg-glass-hover hover:text-foreground border-0 bg-transparent cursor-pointer flex items-center justify-center"
              >
                <X size={14} />
              </button>
            </div>

            {/* Priority distributions breakdown (with interactive filter clicking) */}
            <div className="flex flex-col gap-2.5">
              <h4 className="text-[10px] font-extrabold uppercase tracking-widest text-foreground-muted">Priority Heatmap</h4>
              
              <div className="flex flex-col gap-2">
                {[
                  { id: 'high', label: 'High Priority', count: highCount, colorClass: 'text-red-500', bgClass: 'bg-red-500/10', borderClass: 'border-red-500/20' },
                  { id: 'medium', label: 'Medium Priority', count: mediumCount, colorClass: 'text-amber-500', bgClass: 'bg-amber-500/10', borderClass: 'border-amber-500/20' },
                  { id: 'low', label: 'Low Priority', count: lowCount, colorClass: 'text-emerald-500', bgClass: 'bg-emerald-500/10', borderClass: 'border-emerald-500/20' }
                ].map(p => {
                  const isActive = filterPriority === p.id
                  return (
                    <button
                      key={p.id}
                      onClick={() => handlePriorityFilterToggle(p.id)}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-all duration-200 cursor-pointer
                        ${isActive 
                          ? 'border-[var(--accent)] bg-accent-light text-foreground shadow-sm ring-1 ring-[var(--accent)]/10 scale-[1.01]' 
                          : 'border-border/30 bg-background/30 hover:border-border-strong hover:bg-background/60 text-foreground-muted hover:text-foreground'}`}
                    >
                      <div className="flex items-center gap-2">
                        <Flag size={12} className={p.colorClass} />
                        <span className="text-xs font-bold">{p.label}</span>
                      </div>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${p.bgClass} ${p.colorClass} ${p.borderClass} border`}>
                        {p.count} active
                      </span>
                    </button>
                  )
                })}
              </div>
              {filterPriority !== 'all' && (
                <button 
                  onClick={() => setFilterPriority('all')}
                  className="text-[10px] font-bold text-[var(--accent)] hover:underline flex items-center justify-end gap-1 mt-1 cursor-pointer bg-transparent border-none"
                >
                  Clear filter <ChevronRight size={10} />
                </button>
              )}
            </div>

            {/* Upcoming / Overdue list */}
            <div className="flex flex-col gap-3 mt-1.5 flex-1 min-h-[250px]">
              <h4 className="text-[10px] font-extrabold uppercase tracking-widest text-foreground-muted">Alerts Feed</h4>
              
              <div className="flex flex-col gap-2.5 overflow-y-auto max-h-[360px] pr-1">
                {activeReminders.map(todo => {
                  const overdue = isOverdue(todo.due_date, todo.status)
                  const dueSoon = isDueSoon(todo.due_date, todo.status)
                  
                  return (
                    <div 
                      key={`rem-${todo.id}`} 
                      onClick={() => openEditModal(todo)}
                      className={`relative p-3 rounded-2xl border text-left cursor-pointer hover:shadow-md transition-all flex flex-col gap-1.5
                        ${overdue ? 'bg-red-500/[0.04] border-red-500/25 hover:border-red-500/40' 
                          : dueSoon ? 'bg-amber-500/[0.04] border-amber-500/25 hover:border-amber-500/40' 
                          : 'bg-background/20 border-border/30 hover:border-border-strong'}`}
                    >
                      {/* Alert banner indicator bar */}
                      <div className={`absolute top-0 left-0 w-1 h-full rounded-l-2xl 
                        ${overdue ? 'bg-red-500' : dueSoon ? 'bg-amber-500 animate-pulse' : 'bg-blue-400'}`} 
                      />
                      
                      <div className="flex justify-between items-start pl-2">
                        <div className="flex-1 min-w-0 pr-2">
                          <p className="text-[11px] font-extrabold text-foreground truncate">{todo.title}</p>
                          <p className="text-[9px] text-foreground-muted mt-0.5 truncate">{formatReminderDate(todo.due_date)}</p>
                        </div>
                        
                        <button 
                          onClick={(e) => { e.stopPropagation(); moveTo(todo.id, 'done') }}
                          className="p-1 rounded-full bg-glass hover:bg-emerald-500/20 hover:text-emerald-400 text-foreground-muted transition-colors shrink-0" 
                          title="Complete Task"
                        >
                          <CheckCircle2 size={13} />
                        </button>
                      </div>

                      {/* Overdue alert tags */}
                      <div className="flex justify-between items-center pl-2 pt-1 border-t border-border/10">
                        <span className={`text-[8px] font-black uppercase tracking-wider flex items-center gap-0.5
                          ${overdue ? 'text-red-500' : dueSoon ? 'text-amber-500 animate-pulse' : 'text-blue-400'}`}>
                          {overdue ? <AlertTriangle size={9} /> : <Clock size={9} />}
                          {overdue ? 'Overdue' : dueSoon ? 'Due Soon' : 'Scheduled'}
                        </span>
                        <span className="text-[8.5px] font-mono font-bold text-foreground-muted">
                          {getRelativeTime(todo.due_date)}
                        </span>
                      </div>
                    </div>
                  )
                })}

                {activeReminders.length === 0 && (
                  <div className="text-center py-12 text-[10px] text-foreground-muted opacity-40 select-none border border-dashed border-border/30 rounded-2xl">
                    No deadlines or reminders scheduled.
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Frosted Glass Edit Modal */}
      {editingTodo && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div 
            className="w-full max-w-md rounded-3xl p-6 shadow-2xl scale-in"
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--glass-border)',
              boxShadow: '0 25px 70px rgba(0, 0, 0, 0.4)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-border/20">
              <h3 className="text-sm font-black text-foreground flex items-center gap-2">
                <Edit2 size={14} className="text-[var(--accent)]" />
                Edit Task Details
              </h3>
              <button 
                className="p-1 rounded-lg text-foreground-muted hover:bg-glass-hover hover:text-foreground border-0 bg-transparent cursor-pointer flex items-center justify-center"
                onClick={() => setEditingTodo(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <div>
                <label className="text-[9px] font-black text-foreground-muted uppercase tracking-widest block mb-1">Title</label>
                <input 
                  className="input w-full text-xs" 
                  value={editForm.title} 
                  onChange={e => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Task title..."
                />
              </div>

              <div>
                <label className="text-[9px] font-black text-foreground-muted uppercase tracking-widest block mb-1">
                  Description / Checklist (- [ ] Task)
                </label>
                <textarea 
                  className="input w-full min-h-[110px] py-2 px-3 resize-y font-sans text-xs leading-relaxed" 
                  value={editForm.description} 
                  onChange={e => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Details or checklists..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[9px] font-black text-foreground-muted uppercase tracking-widest block mb-1">Priority</label>
                  <select 
                    className="input w-full text-xs" 
                    value={editForm.priority}
                    onChange={e => setEditForm(prev => ({ ...prev, priority: e.target.value }))}
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                  </select>
                </div>

                <div>
                  <label className="text-[9px] font-black text-foreground-muted uppercase tracking-widest block mb-1">Due Date</label>
                  <input 
                    type="datetime-local" 
                    className="input w-full text-xs" 
                    value={editForm.due_date}
                    onChange={e => setEditForm(prev => ({ ...prev, due_date: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 justify-end mt-6 pt-3 border-t border-border/20">
              <button 
                className="btn btn-secondary py-2 px-4.5 text-xs font-bold rounded-xl border-border/40"
                onClick={() => setEditingTodo(null)}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary py-2 px-5 text-xs font-bold rounded-xl"
                onClick={saveEdit}
                disabled={!editForm.title.trim()}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
      
    </div>
  )
}
