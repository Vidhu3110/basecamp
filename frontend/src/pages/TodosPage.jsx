import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { useTheme } from '../hooks/useTheme'
import {
  Plus, Trash2, Calendar, X, Check,
  Circle, Clock, ChevronDown, ChevronRight,
  Share2, MoreHorizontal, CheckCircle2,
  Folder, Layers, AlertCircle, Edit2
} from 'lucide-react'

const PRIORITY = {
  high:   { label: 'High',   color: '#ef4444', bg: 'var(--pastel-pink)' },
  medium: { label: 'Medium', color: '#f59e0b', bg: 'var(--pastel-yellow)' },
  low:    { label: 'Low',    color: '#10b981', bg: 'var(--pastel-mint)' },
}

const CATEGORIES = ['This week', 'This month', 'Personal', 'Books read']

const CARD_IMAGES = [
  '/fluid_art_pink.png',
  '/fluid_art_blue.png',
  '/fluid_art_green.png'
]

const getStartOfWeek = (d) => {
  const date = new Date(d)
  const day = date.getDay()
  const diff = date.getDate() - day + (day === 0 ? -6 : 1) // adjust when day is sunday
  const start = new Date(date.setDate(diff))
  start.setHours(0, 0, 0, 0)
  return start
}

const getWeekNumber = (d) => {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const dayNum = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  return Math.ceil((((date - yearStart) / 86400000) + 1) / 7)
}

const getWeekHeaderLabel = (weekStart) => {
  const optionsMonth = { month: 'long' }
  const startMonth = weekStart.toLocaleDateString([], optionsMonth)
  const startYear = weekStart.getFullYear()
  
  const endOfWeek = new Date(weekStart)
  endOfWeek.setDate(weekStart.getDate() + 6)
  const endMonth = endOfWeek.toLocaleDateString([], optionsMonth)
  const endYear = endOfWeek.getFullYear()
  
  if (startYear !== endYear) {
    return `${startMonth} ${startYear} - ${endMonth} ${endYear}`
  }
  if (startMonth !== endMonth) {
    return `${startMonth} - ${endMonth} ${startYear}`
  }
  return `${startMonth} ${startYear}`
}

const TASK_TYPES = [
  { label: 'Data at risk', bg: '#fecfef', iconColor: '#d6688b' },
  { label: 'Meet', bg: '#d7e3f4', iconColor: '#3f6296' },
  { label: 'Design team', bg: '#d1ede6', iconColor: '#2b7a66' },
  { label: 'Development team', bg: '#fbcfee', iconColor: '#b24f8d' },
  { label: 'General', bg: '#f4f4f5', iconColor: '#71717a' },
]

export default function TodosPage() {
  const { toast } = useToast()
  const { theme } = useTheme() || {}
  const [todos, setTodos] = useState([])
  const [expanded, setExpanded] = useState({
    'This week': true,
    'This month': false,
    'Personal': true,
    'Books read': false
  })
  
  // Sidebar input state for each folder
  const [inputVals, setInputVals] = useState({
    'This week': '',
    'This month': '',
    'Personal': '',
    'Books read': ''
  })

  // Edit/Create modal state
  const [editingId, setEditingId] = useState(null) // 'new' or todo ID
  const [editForm, setEditForm] = useState({
    title: '',
    priority: 'medium',
    category: 'This week',
    due_date: '',
    description: '',
    task_type: 'General'
  })

  // Active day selection in timeline
  const [activeDay, setActiveDay] = useState(() => {
    const day = new Date().getDay()
    return (day + 6) % 7
  })

  // Selected calendar week start date
  const [currentWeekStart, setCurrentWeekStart] = useState(() => getStartOfWeek(new Date()))

  // Selected task type filter state ('all' or type label)
  const [selectedTaskType, setSelectedTaskType] = useState('all')

  useEffect(() => {
    api.getTodos().then(setTodos).catch(() => toast.error('Failed to load tasks'))
  }, [toast])

  const toggleFolder = (folder) => {
    setExpanded(prev => ({ ...prev, [folder]: !prev[folder] }))
  }

  const handleInputChange = (folder, val) => {
    setInputVals(prev => ({ ...prev, [folder]: val }))
  }

  // Add todo inline in specific category
  const handleAddInline = async (folder) => {
    const title = inputVals[folder].trim()
    if (!title) return
    try {
      const t = await api.createTodo({
        title,
        priority: 'medium',
        due_date: '',
        category: folder,
        status: 'todo',
        description: ''
      })
      setTodos(prev => [t, ...prev])
      setInputVals(prev => ({ ...prev, [folder]: '' }))
      toast.success(`"${title}" added to ${folder}`)
    } catch {
      toast.error('Failed to add task')
    }
  }

  // Toggle todo status between done and todo
  const toggleTodo = async (todo) => {
    try {
      const newStatus = todo.status === 'done' ? 'todo' : 'done'
      const updated = await api.updateTodo(todo.id, { status: newStatus })
      setTodos(prev => prev.map(x => x.id === todo.id ? updated : x))
      if (newStatus === 'done') {
        toast.success(`"${todo.title}" completed! 🎉`)
      } else {
        toast.success(`"${todo.title}" is active again`)
      }
    } catch {
      toast.error('Failed to update task')
    }
  }

  // Delete todo
  const deleteTodo = async (id, title) => {
    if (!window.confirm(`Delete "${title}"?`)) return
    try {
      await api.deleteTodo(id)
      setTodos(prev => prev.filter(x => x.id !== id))
      toast.success(`"${title}" deleted`)
    } catch {
      toast.error('Failed to delete')
    }
  }

  const openEdit = (t) => {
    setEditingId(t.id)
    setEditForm({
      title: t.title,
      priority: t.priority || 'medium',
      category: t.category || 'This week',
      due_date: t.due_date || '',
      description: t.description || '',
      task_type: t.task_type || 'General'
    })
  }

  const saveEdit = async () => {
    if (!editForm.title.trim()) return
    try {
      if (editingId === 'new') {
        const t = await api.createTodo({
          title: editForm.title.trim(),
          priority: editForm.priority,
          category: editForm.category,
          due_date: editForm.due_date,
          status: 'todo',
          description: editForm.description,
          task_type: editForm.task_type || 'General'
        })
        setTodos(prev => [t, ...prev])
        toast.success(`"${t.title}" created!`)
      } else {
        const t = await api.updateTodo(editingId, editForm)
        setTodos(prev => prev.map(x => x.id === editingId ? t : x))
        toast.success('Task updated')
      }
      setEditingId(null)
    } catch {
      toast.error('Failed to save task')
    }
  }

  // Task type filter predicate
  const matchesTaskType = (todo) => {
    if (selectedTaskType === 'all') return true
    return (todo.task_type || 'General').toLowerCase() === selectedTaskType.toLowerCase()
  }

  // Filter tasks based on the active task type selector
  const filteredTodos = todos.filter(matchesTaskType)

  // Map a date string into a calendar day index (0-6) and time slot
  const getDayIndexAndSlot = (dateStr) => {
    if (!dateStr) return null
    try {
      const date = new Date(dateStr)
      if (isNaN(date.getTime())) return null
      
      // Check if todo falls in the current active week
      const weekStart = new Date(currentWeekStart)
      weekStart.setHours(0, 0, 0, 0)
      const weekEnd = new Date(weekStart)
      weekEnd.setDate(weekStart.getDate() + 7)
      
      if (date < weekStart || date >= weekEnd) {
        return null
      }
      
      const day = (date.getDay() + 6) % 7 // Monday = 0, Sunday = 6
      const hours = date.getHours()
      const minutes = date.getMinutes()
      
      const isAllDay = !dateStr.includes('T') || (hours === 0 && minutes === 0)
      const slot = isAllDay ? 'All Day' : `${hours}:00`
      const timeLabel = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      return { day, slot, hour: hours, isAllDay, timeLabel }
    } catch {
      return null
    }
  }

  // Parse actual DB todos into calendar events
  const dbEvents = filteredTodos
    .map(todo => {
      const mapped = getDayIndexAndSlot(todo.due_date)
      if (!mapped) return null
      
      let bg = 'var(--pastel-mint)'
      let border = 'rgba(16, 185, 129, 0.25)'
      let color = 'var(--text)'
      if (todo.priority === 'high') {
        bg = 'var(--pastel-pink)'
        border = 'rgba(239, 68, 68, 0.25)'
      } else if (todo.priority === 'medium') {
        bg = 'var(--pastel-yellow)'
        border = 'rgba(245, 158, 11, 0.25)'
      }
      
      return {
        id: todo.id,
        todo,
        day: mapped.day,
        time: mapped.slot,
        hour: mapped.hour,
        isAllDay: mapped.isAllDay,
        title: todo.title,
        timeLabel: mapped.timeLabel,
        bg,
        border,
        color,
        isDb: true
      }
    })
    .filter(Boolean)

  const mergedEvents = dbEvents

  // Default grid hours range: 9 AM to 5 PM
  let startHour = 9
  let endHour = 17
  
  const visibleEventHours = dbEvents.filter(e => !e.isAllDay).map(e => e.hour)
  if (visibleEventHours.length > 0) {
    startHour = Math.min(startHour, ...visibleEventHours)
    endHour = Math.max(endHour, ...visibleEventHours)
  }
  
  const timeSlots = ['All Day']
  for (let h = startHour; h <= endHour; h++) {
    timeSlots.push(`${h}:00`)
  }

  // Handle cell clicks to schedule a new task
  const handleCellClick = (dayIndex, timeSlot) => {
    const targetDate = new Date(currentWeekStart)
    targetDate.setDate(currentWeekStart.getDate() + dayIndex)
    
    let hourNum = 9
    let minNum = 0
    if (timeSlot !== 'All Day') {
      const [hourVal] = timeSlot.split(':')
      hourNum = parseInt(hourVal, 10)
    }
    targetDate.setHours(hourNum, minNum, 0, 0)
    
    const year = targetDate.getFullYear()
    const month = String(targetDate.getMonth() + 1).padStart(2, '0')
    const day = String(targetDate.getDate()).padStart(2, '0')
    const hoursStr = String(targetDate.getHours()).padStart(2, '0')
    const minutesStr = String(targetDate.getMinutes()).padStart(2, '0')
    const defaultDate = `${year}-${month}-${day}T${hoursStr}:${minutesStr}`
    
    setEditingId('new')
    setEditForm({
      title: '',
      priority: 'medium',
      category: 'This week',
      due_date: defaultDate,
      task_type: selectedTaskType === 'all' ? 'General' : selectedTaskType,
      description: ''
    })
  }

  // Handle event blocks click
  const handleEventClick = (e, block) => {
    e.stopPropagation()
    if (block.isDb) {
      openEdit(block.todo)
    }
  }

  // Slice todos list for bottom tasks deck
  const inProgressList = todos.filter(t => t.status !== 'done').slice(0, 8)

  const weekDates = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(currentWeekStart)
    d.setDate(currentWeekStart.getDate() + i)
    weekDates.push(d)
  }

  const WEEK_DAYS = weekDates.map((dateObj, idx) => {
    const dayOfMonth = dateObj.getDate()
    const numStr = dayOfMonth < 10 ? `0${dayOfMonth}` : `${dayOfMonth}`
    const labels = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
    
    const today = new Date()
    const isToday = dateObj.getDate() === today.getDate() &&
                    dateObj.getMonth() === today.getMonth() &&
                    dateObj.getFullYear() === today.getFullYear()

    return {
      num: numStr,
      label: labels[idx],
      date: dateObj,
      active: activeDay === idx,
      isToday
    }
  })

  const handleTaskTypeToggle = (label) => {
    setSelectedTaskType(prev => prev === label ? 'all' : label)
  }

  const navigateWeek = (weeksToMove) => {
    const nextWeek = new Date(currentWeekStart)
    nextWeek.setDate(currentWeekStart.getDate() + weeksToMove * 7)
    setCurrentWeekStart(nextWeek)
  }

  const formatSlotHeader = (slot) => {
    if (slot === 'All Day') return 'All Day'
    const hour = parseInt(slot.split(':')[0], 10)
    if (hour === 12) return 'noon'
    const ampm = hour >= 12 ? 'pm' : 'am'
    const displayHour = hour % 12 === 0 ? 12 : hour % 12
    return `${displayHour} ${ampm}`
  }

  const getTaskTypeCount = (label) => {
    return todos.filter(t => (t.task_type || 'General').toLowerCase() === label.toLowerCase()).length
  }

  return (
    <div className="flex h-[calc(100vh-var(--topbar-h))] overflow-hidden -m-8 font-sans bg-[var(--bg)] text-[var(--text)] transition-colors duration-200">
      
      {/* ─── LEFT SIDEBAR (Theme-integrated Side Panel) ─── */}
      <aside className="w-[280px] bg-[var(--bg-2)] text-[var(--text-secondary)] flex flex-col p-6 shrink-0 h-full overflow-y-auto scrollbar-none border-r border-[var(--border)]">
        <div className="space-y-6 flex-1">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 select-none">
            <span className="font-heading text-lg font-bold text-[var(--text)] tracking-wide">Todos</span>
            <div className="flex gap-2">
              <button 
                onClick={() => {
                  setEditingId('new')
                  setEditForm({ title: '', priority: 'medium', category: 'This week', due_date: '', description: '' })
                }} 
                className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--surface)] hover:bg-[var(--glass-hover)] text-[var(--text-secondary)] border border-[var(--border)]/40 transition-colors"
                title="Create task"
              >
                <Plus size={14} />
              </button>
              <button className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--surface)] hover:bg-[var(--glass-hover)] text-[var(--text-secondary)] border border-[var(--border)]/40 transition-colors">
                <MoreHorizontal size={14} />
              </button>
            </div>
          </div>

          {/* Folder Categories Tree */}
          <nav className="space-y-4">
            {CATEGORIES.map(folder => {
              const isFolderExpanded = expanded[folder]
              const folderTasks = filteredTodos.filter(t => (t.category || 'This week') === folder)
              const val = inputVals[folder]

              return (
                <div key={folder} className="space-y-2">
                  {/* Category Header */}
                  <button
                    onClick={() => toggleFolder(folder)}
                    className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] font-heading hover:text-[var(--text)] py-1.5 transition-colors focus:outline-none"
                  >
                    <span>{folder}</span>
                    <span className="text-[var(--text-muted)]">
                      {isFolderExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </span>
                  </button>

                  {/* Category Tasks List */}
                  {isFolderExpanded && (
                    <div className="space-y-1.5 pl-1.5 animate-fade-in">
                      {folderTasks.map(todo => {
                        const isDone = todo.status === 'done'
                        return (
                          <div 
                            key={todo.id} 
                            className="flex items-start justify-between group gap-2 p-1.5 hover:bg-[var(--glass-hover)] rounded-lg transition-colors cursor-pointer"
                          >
                            <div className="flex items-start gap-2.5 min-w-0 flex-1" onClick={() => toggleTodo(todo)}>
                              <button className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition-all shrink-0 ${
                                isDone 
                                  ? 'border-[var(--accent)] bg-[var(--accent-light)] text-[var(--accent)]' 
                                  : 'border-[var(--border)] text-transparent hover:border-[var(--accent)]/70'
                              }`}>
                                {isDone && <Check size={10} strokeWidth={3} />}
                              </button>
                              <span className={`text-xs font-medium leading-normal break-words ${
                                isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-secondary)]'
                              }`}>
                                {todo.title}
                              </span>
                            </div>
                            
                            {/* Hover action menu */}
                            <div className="opacity-0 group-hover:opacity-100 flex gap-1.5 shrink-0 transition-opacity self-center">
                              <button 
                                onClick={(e) => { e.stopPropagation(); openEdit(todo) }} 
                                className="text-[var(--text-muted)] hover:text-[var(--text)]"
                                title="Edit"
                              >
                                <Edit2 size={11} />
                              </button>
                              <button 
                                onClick={(e) => { e.stopPropagation(); deleteTodo(todo.id, todo.title) }} 
                                className="text-[var(--text-muted)] hover:text-red-400"
                                title="Delete"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          </div>
                        )
                      })}

                      {/* Inline Quick Add Task input */}
                      <div className="flex items-center gap-2.5 p-1.5 bg-[var(--surface)] border border-[var(--border)] rounded-lg mt-2 focus-within:border-[var(--text-muted)]/40 transition-colors">
                        <Plus size={13} className="text-[var(--text-muted)] shrink-0" />
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => handleInputChange(folder, e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleAddInline(folder)}
                          placeholder="Todo"
                          className="bg-transparent border-none text-xs text-[var(--text)] placeholder-[var(--text-muted)] focus:outline-none w-full"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </nav>
        </div>
      </aside>

      {/* ─── MAIN CONTENT AREA (Theme Background) ─── */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden p-8 gap-6">
        
        {/* Row 1: Timeline Calendar Header */}
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 select-none">
            <span className="font-heading text-lg font-black text-[var(--text)] font-mono">
              {getWeekHeaderLabel(currentWeekStart)}
            </span>
            <span className="text-[var(--text-muted)] font-bold">/</span>
            <div className="flex items-center gap-1 cursor-pointer group text-[var(--text-secondary)] hover:text-[var(--text)] transition-colors">
              <span className="font-heading text-xs font-bold uppercase tracking-wider">
                W{getWeekNumber(currentWeekStart)}
              </span>
              <ChevronDown size={14} className="text-[var(--text-muted)] group-hover:text-[var(--text)]" />
            </div>
            
            <div className="flex items-center gap-1.5 ml-4">
              <button 
                onClick={() => navigateWeek(-1)}
                className="w-6 h-6 rounded-lg bg-[var(--card)] hover:bg-[var(--glass-hover)] border border-[var(--border)] flex items-center justify-center text-[var(--text-secondary)] shadow-sm transition-colors"
              >
                <span className="text-xs font-bold font-mono">←</span>
              </button>
              <button 
                onClick={() => navigateWeek(1)}
                className="w-6 h-6 rounded-lg bg-[var(--card)] hover:bg-[var(--glass-hover)] border border-[var(--border)] flex items-center justify-center text-[var(--text-secondary)] shadow-sm transition-colors"
              >
                <span className="text-xs font-bold font-mono">→</span>
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <button 
              onClick={() => {
                const todayStart = getStartOfWeek(new Date())
                setCurrentWeekStart(todayStart)
                const day = new Date().getDay()
                setActiveDay((day + 6) % 7)
              }}
              className="text-xs font-bold px-4 py-2 bg-[var(--surface)] border border-[var(--border)] rounded-xl hover:bg-[var(--glass-hover)] transition-colors text-[var(--text-secondary)] hover:text-[var(--text)] shadow-sm"
            >
              Today
            </button>
          </div>
        </div>

        {/* Row 2: Timeline Schedule Grid */}
        <div className="flex-1 min-h-0 bg-[var(--card)] border border-[var(--border)]/60 rounded-[28px] shadow-sm flex flex-col p-6 overflow-hidden">
          {/* Day Headers row */}
          <div className="grid grid-cols-8 gap-4 pb-4 border-b border-[var(--border)]/60 select-none">
            {/* Hour marker blank box */}
            <div />
            {WEEK_DAYS.map((d, index) => (
              <div 
                key={d.num} 
                onClick={() => setActiveDay(index)}
                className={`flex flex-col items-center cursor-pointer transition-all ${
                  d.active 
                    ? 'text-[var(--text)] scale-105 font-bold' 
                    : d.isToday 
                      ? 'text-[var(--accent)] font-semibold' 
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                }`}
              >
                <span className="font-heading text-2xl font-black leading-none font-mono">{d.num}</span>
                <span className="text-[9px] font-bold uppercase tracking-wider mt-1">{d.label}</span>
                {d.active && <div className="w-4 h-[2px] bg-[var(--accent)] mt-2.5 rounded-full" />}
              </div>
            ))}
          </div>

          {/* Timeline scroll cells */}
          <div className="flex-1 overflow-y-auto scrollbar-none py-4 relative">
            {timeSlots.map(time => {
              return (
                <div key={time} className="grid grid-cols-8 gap-4 min-h-[58px] border-b border-[var(--border)]/30 items-center relative">
                  {/* Left time label */}
                  <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest text-right pr-2 select-none">
                    {formatSlotHeader(time)}
                  </div>

                  {/* Day cells */}
                  {[0, 1, 2, 3, 4, 5, 6].map(dayIndex => {
                    const block = mergedEvents.find(b => b.day === dayIndex && b.time === time)

                    return (
                      <div 
                        key={dayIndex} 
                        onClick={() => handleCellClick(dayIndex, time)}
                        className="h-full w-full relative flex items-center justify-center min-h-[50px] border-r border-[var(--border)]/30 last:border-r-0 hover:bg-[var(--glass-hover)] transition-colors cursor-pointer group"
                      >
                        {/* Interactive hovered Plus icon indicating cell schedule capability */}
                        {!block && (
                          <Plus size={11} className="text-[var(--text-muted)]/50 opacity-0 group-hover:opacity-100 transition-opacity" />
                        )}

                        {block && (
                          <div 
                            onClick={(e) => handleEventClick(e, block)}
                            style={{ backgroundColor: block.bg, color: block.color, borderColor: block.border }}
                            className="absolute inset-x-0 inset-y-1 rounded-xl p-2.5 flex flex-col justify-between shadow-sm hover:scale-[1.02] hover:shadow-md transition-all font-sans border cursor-pointer"
                            title="Click to edit task details"
                          >
                            <div className="font-bold text-[10px] truncate leading-tight flex items-center gap-1">
                              <span>{block.title}</span>
                            </div>
                            <div className="text-[8px] font-semibold opacity-75">{block.timeLabel}</div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>

        {/* Row 3: Tasks in Progress Slider (Full Width) */}
        <div className="bg-[var(--card)] border border-[var(--border)]/60 rounded-[28px] p-5 h-[210px] flex flex-col overflow-hidden shrink-0 select-none">
          <h3 className="font-heading text-xs font-black text-[var(--text)] uppercase tracking-wider mb-3 flex items-center justify-between">
            <span>Tasks in progress</span>
            <span className="text-[10px] text-[var(--text-muted)] font-mono font-bold">
              {inProgressList.length} Active Tasks
            </span>
          </h3>
          <div className="flex-1 flex gap-4 overflow-x-auto scrollbar-none pb-1">
            {inProgressList.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-[var(--text-muted)] text-xs font-medium border border-dashed border-[var(--border)] rounded-2xl select-none">
                No tasks currently in progress. Add some above!
              </div>
            ) : (
              inProgressList.map((todo, index) => {
                const imgPath = CARD_IMAGES[index % CARD_IMAGES.length]
                const isDone = todo.status === 'done'
                const pri = PRIORITY[todo.priority] || PRIORITY.medium

                return (
                  <div 
                    key={todo.id}
                    className="w-[240px] h-full rounded-2xl shrink-0 flex flex-col justify-between p-4 shadow-md relative overflow-hidden group hover:-translate-y-1 hover:shadow-xl hover:border-white/20 transition-all duration-300 border border-white/10 cursor-pointer bg-zinc-950 text-white"
                    onClick={() => toggleTodo(todo)}
                    title="Click to toggle completion status"
                  >
                    {/* Premium CGI Fluid art background image with hover zoom */}
                    <img 
                      src={imgPath} 
                      alt="CGI abstract sculpture background"
                      className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-65 group-hover:scale-105 transition-all duration-500 select-none pointer-events-none"
                    />
                    {/* Dark overlay gradient to ensure high readability */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent pointer-events-none" />
                    
                    {/* Top row: tags */}
                    <div className="z-10 flex justify-between items-start gap-1">
                      <span className="text-[9px] font-black px-2 py-0.5 rounded-full border border-white/5 bg-white/10 backdrop-blur-sm tracking-wide">
                        {todo.category || 'This week'}
                      </span>
                      <span 
                        style={{ backgroundColor: `${pri.color}20`, borderColor: `${pri.color}40`, color: pri.color }} 
                        className="text-[9px] font-black px-2.5 py-0.5 rounded-full border backdrop-blur-sm tracking-wider uppercase"
                      >
                        {pri.label}
                      </span>
                    </div>

                    {/* Middle row: title + description */}
                    <div className="z-10 mt-2.5 flex-1 flex flex-col justify-center">
                      <div className={`text-[13px] font-black text-white leading-snug line-clamp-2 ${isDone ? 'line-through text-white/50' : ''}`} title={todo.title}>
                        {todo.title}
                      </div>
                      {todo.description && (
                        <p className="text-[10px] text-white/60 line-clamp-1 mt-1 font-medium font-sans">
                          {todo.description}
                        </p>
                      )}
                    </div>

                    {/* Bottom row: status badge and check toggle */}
                    <div className="z-10 flex justify-between items-center gap-2 mt-2 pt-1 border-t border-white/5">
                      {isDone ? (
                        <span className="text-[9px] font-extrabold px-2 py-1 bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 rounded-lg flex items-center gap-1 shadow-sm font-sans tracking-wide">
                          <Check size={9} strokeWidth={3} />
                          Completed
                        </span>
                      ) : (
                        <span className="text-[9px] font-extrabold px-2 py-1 bg-white/10 border border-white/15 text-white/90 rounded-lg flex items-center gap-1 shadow-sm font-sans tracking-wide">
                          <Clock size={9} strokeWidth={3} />
                          In progress
                        </span>
                      )}
                      
                      {/* Check toggle indicator */}
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                        isDone 
                          ? 'border-emerald-400 bg-emerald-400 text-black shadow-[0_0_8px_rgba(52,211,153,0.5)]' 
                          : 'border-white/30 group-hover:border-white/60 text-transparent'
                      }`}>
                        <Check size={10} strokeWidth={3} />
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

      </main>

      {/* Create / Edit Modal popup */}
      {editingId && (
        <div onClick={() => setEditingId(null)} className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/45 backdrop-blur-md p-4 animate-fade-in">
          <div onClick={e => e.stopPropagation()} className="bg-[var(--card)] rounded-[28px] border border-[var(--border)] shadow-2xl p-6 w-full max-w-md my-auto mx-auto flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="font-heading text-sm font-black text-[var(--text)]">
                {editingId === 'new' ? 'Schedule New Task' : 'Edit Task Details'}
              </span>
              <button onClick={() => setEditingId(null)} className="text-[var(--text-muted)] hover:text-[var(--text)]">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block font-heading">Title</label>
                <input 
                  type="text"
                  value={editForm.title} 
                  onChange={e => setEditForm(p => ({ ...p, title: e.target.value }))}
                  placeholder="Task title..."
                  className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text)] font-medium focus:outline-none focus:border-[var(--text-muted)] transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block font-heading">Category / Folder</label>
                <select
                  value={editForm.category}
                  onChange={e => setEditForm(p => ({ ...p, category: e.target.value }))}
                  className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--text)] font-semibold focus:outline-none"
                >
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block font-heading">Priority</label>
                  <select 
                    value={editForm.priority} 
                    onChange={e => setEditForm(p => ({ ...p, priority: e.target.value }))}
                    className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--text)] font-semibold focus:outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block font-heading">Due Date</label>
                  <input 
                    type="datetime-local" 
                    value={editForm.due_date} 
                    onChange={e => setEditForm(p => ({ ...p, due_date: e.target.value }))}
                    className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--text)] font-medium focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block font-heading">Notes / Description</label>
                <textarea 
                  value={editForm.description} 
                  onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))}
                  rows={3} 
                  placeholder="Notes..."
                  className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text)] font-medium focus:outline-none focus:border-[var(--text-muted)] transition-colors resize-none"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-2">
              {editingId !== 'new' && (
                <button
                  onClick={async () => {
                    const todoToDel = todos.find(t => t.id === editingId)
                    if (todoToDel) {
                      await deleteTodo(todoToDel.id, todoToDel.title)
                      setEditingId(null)
                    }
                  }}
                  className="px-4 py-2.5 border border-red-500/30 text-red-500 hover:bg-red-500/10 rounded-xl font-semibold text-xs transition-colors shrink-0"
                >
                  Delete
                </button>
              )}
              <button 
                onClick={() => setEditingId(null)} 
                className="flex-1 px-4 py-2.5 border border-[var(--border)] text-[var(--text-secondary)] rounded-xl hover:bg-[var(--glass-hover)] font-semibold text-xs transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={saveEdit} 
                disabled={!editForm.title.trim()}
                className="flex-1 px-4 py-2.5 bg-[var(--accent)] text-[var(--bg)] rounded-xl hover:opacity-90 font-bold text-xs transition-colors shadow-md disabled:opacity-50"
              >
                {editingId === 'new' ? 'Schedule Task' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
