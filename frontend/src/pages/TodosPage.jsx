import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import {
  Plus, Trash2, Flag, Calendar, X,
  CheckCircle2, Circle, BellRing, Clock,
  AlertTriangle, Edit2, Check, Search
} from 'lucide-react'

const PRIORITY = {
  high:   { label: 'High',   color: '#ef4444', bg: 'var(--pastel-pink)' },
  medium: { label: 'Medium', color: '#f59e0b', bg: 'var(--pastel-yellow)' },
  low:    { label: 'Low',    color: '#10b981', bg: 'var(--pastel-mint)' },
}

const isOverdue  = (d, s) => d && s !== 'done' && new Date(d) < new Date()
const isDueSoon  = (d, s) => { if (!d || s === 'done') return false; const ms = new Date(d) - new Date(); return ms > 0 && ms < 86400000 }
const relTime    = (d) => {
  if (!d) return ''
  const ms = new Date(d) - new Date(), neg = ms < 0, abs = Math.abs(ms)
  const days = Math.floor(abs / 86400000), hrs = Math.floor(abs / 3600000), mins = Math.floor(abs / 60000)
  if (days > 0)  return neg ? `${days}d ago` : `in ${days}d`
  if (hrs > 0)   return neg ? `${hrs}h ago`  : `in ${hrs}h`
  return neg ? `${mins}m ago` : `in ${mins}m`
}
const fmtDate = (d) => {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export default function TodosPage() {
  const { toast } = useToast()
  const [todos, setTodos]           = useState([])
  const [search, setSearch]         = useState('')
  const [form, setForm]             = useState({ title: '', priority: 'medium', due_date: '' })
  const [showForm, setShowForm]     = useState(false)
  const [editingId, setEditingId]   = useState(null)
  const [editForm, setEditForm]     = useState({ title: '', priority: 'medium', due_date: '', description: '' })
  const [filterPri, setFilterPri]   = useState('all')

  useEffect(() => { api.getTodos().then(setTodos) }, [])

  const active   = todos.filter(t => t.status !== 'done')
  const done     = todos.filter(t => t.status === 'done')
  const reminders = active.filter(t => t.due_date).sort((a, b) => new Date(a.due_date) - new Date(b.due_date))
  const todoReminders = active.filter(t => !t.due_date)

  const filtered = active.filter(t => {
    const matchSearch = !search || t.title.toLowerCase().includes(search.toLowerCase())
    const matchPri    = filterPri === 'all' || t.priority === filterPri
    return matchSearch && matchPri
  })

  const addTodo = async () => {
    if (!form.title.trim()) return
    try {
      const t = await api.createTodo({ ...form, status: 'todo', description: '' })
      setTodos(prev => [t, ...prev])
      setForm({ title: '', priority: 'medium', due_date: '' })
      setShowForm(false)
      toast.success(`"${t.title}" added`)
    } catch { toast.error('Failed to add') }
  }

  const complete = async (id) => {
    try {
      const todo = todos.find(x => x.id === id)
      await api.deleteTodo(id)
      setTodos(prev => prev.filter(x => x.id !== id))
      toast.success(`"${todo?.title || 'Task'}" completed and removed! 🎉`)
    } catch { toast.error('Failed to complete') }
  }

  const uncomplete = async (id) => {
    try {
      const t = await api.updateTodo(id, { status: 'todo' })
      setTodos(prev => prev.map(x => x.id === id ? t : x))
    } catch { toast.error('Failed') }
  }

  const deleteTodo = async (id, title) => {
    try {
      await api.deleteTodo(id)
      setTodos(prev => prev.filter(x => x.id !== id))
      toast.success(`"${title}" deleted`)
    } catch { toast.error('Failed to delete') }
  }

  const openEdit = (t) => { setEditingId(t.id); setEditForm({ title: t.title, priority: t.priority || 'medium', due_date: t.due_date || '', description: t.description || '' }) }

  const saveEdit = async () => {
    if (!editForm.title.trim()) return
    try {
      const t = await api.updateTodo(editingId, editForm)
      setTodos(prev => prev.map(x => x.id === editingId ? t : x))
      setEditingId(null)
      toast.success('Task updated')
    } catch { toast.error('Failed to update') }
  }

  const S = {
    page: { display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24, alignItems: 'start', paddingBottom: 40 },
    card: { background: 'var(--card)', borderRadius: 24, border: '1.5px solid var(--glass-border)', boxShadow: 'var(--glass-shadow)' },
  }

  return (
    <div style={S.page}>

      {/* ── LEFT — Todo list ─────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <div>
            <h1 style={{ fontWeight: 800, fontSize: '1.6rem', color: 'var(--text)', letterSpacing: '-0.03em' }}>To-Do List</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 2 }}>
              {active.length} tasks · {done.length} completed
            </p>
          </div>
          <button onClick={() => setShowForm(v => !v)} style={{
            display: 'flex', alignItems: 'center', gap: 8,
            background: 'var(--accent)', color: '#fff', border: 'none',
            borderRadius: 16, padding: '11px 20px', fontWeight: 700, fontSize: '0.88rem',
            cursor: 'pointer', boxShadow: '0 4px 20px rgba(107,92,231,0.3)',
            transition: 'all 0.2s',
          }}
            onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
          >
            <Plus size={16} /> Add Task
          </button>
        </div>

        {/* Progress bar */}
        <div style={{ ...S.card, padding: '16px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            <span>Overall progress</span>
            <span style={{ color: 'var(--accent)' }}>{todos.length > 0 ? Math.round((done.length / todos.length) * 100) : 0}%</span>
          </div>
          <div style={{ height: 8, background: 'var(--bg)', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: 99, transition: 'width 0.8s ease',
              width: `${todos.length > 0 ? (done.length / todos.length) * 100 : 0}%`,
              background: 'linear-gradient(90deg, var(--accent), var(--accent-3))',
            }} />
          </div>
          <div style={{ display: 'flex', gap: 16, marginTop: 12 }}>
            {[
              { label: 'Active',    val: active.length, color: 'var(--accent)' },
              { label: 'Done',      val: done.length,   color: '#10b981' },
              { label: 'Overdue',   val: reminders.filter(t => isOverdue(t.due_date, t.status)).length, color: '#ef4444' },
            ].map(s => (
              <div key={s.label} style={{ flex: 1, background: 'var(--bg)', borderRadius: 12, padding: '10px 12px' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.val}</div>
                <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: 3 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Add form */}
        {showForm && (
          <div style={{ ...S.card, padding: '20px', animation: 'floatUp 0.2s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)' }}>New Task</span>
              <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}><X size={16} /></button>
            </div>
            <input
              autoFocus
              placeholder="What needs to be done?"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && addTodo()}
              style={{
                width: '100%', padding: '11px 14px', borderRadius: 14,
                border: '1.5px solid var(--glass-border)', background: 'var(--bg)',
                fontSize: '0.9rem', color: 'var(--text)', outline: 'none', marginBottom: 12,
                fontFamily: 'inherit',
              }}
              onFocus={e => e.target.style.borderColor = 'rgba(107,92,231,0.4)'}
              onBlur={e => e.target.style.borderColor = 'var(--glass-border)'}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <select
                value={form.priority}
                onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                style={{ flex: 1, padding: '9px 12px', borderRadius: 12, border: '1.5px solid var(--glass-border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.82rem', fontFamily: 'inherit' }}
              >
                <option value="low">🟢 Low</option>
                <option value="medium">🟡 Medium</option>
                <option value="high">🔴 High</option>
              </select>
              <input
                type="datetime-local"
                value={form.due_date}
                onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))}
                style={{ flex: 1, padding: '9px 12px', borderRadius: 12, border: '1.5px solid var(--glass-border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.82rem', fontFamily: 'inherit' }}
              />
            </div>
            <button onClick={addTodo} disabled={!form.title.trim()} style={{
              marginTop: 12, width: '100%', padding: '11px', borderRadius: 14,
              background: form.title.trim() ? 'var(--accent)' : 'var(--bg)',
              color: form.title.trim() ? '#fff' : 'var(--text-muted)',
              border: 'none', fontWeight: 700, fontSize: '0.88rem', cursor: form.title.trim() ? 'pointer' : 'default',
              transition: 'all 0.2s', fontFamily: 'inherit',
            }}>Add Task</button>
          </div>
        )}

        {/* Search + filter */}
        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              placeholder="Search tasks…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                width: '100%', padding: '9px 12px 9px 36px',
                borderRadius: 14, border: '1.5px solid var(--glass-border)',
                background: 'var(--card)', color: 'var(--text)',
                fontSize: '0.82rem', outline: 'none', fontFamily: 'inherit',
              }}
            />
          </div>
          <select
            value={filterPri}
            onChange={e => setFilterPri(e.target.value)}
            style={{ padding: '9px 14px', borderRadius: 14, border: '1.5px solid var(--glass-border)', background: 'var(--card)', color: 'var(--text)', fontSize: '0.82rem', fontFamily: 'inherit' }}
          >
            <option value="all">All priorities</option>
            <option value="high">🔴 High</option>
            <option value="medium">🟡 Medium</option>
            <option value="low">🟢 Low</option>
          </select>
        </div>

        {/* Active tasks */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.length === 0 && (
            <div style={{ ...S.card, padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              <CheckCircle2 size={36} style={{ margin: '0 auto 12px', opacity: 0.2 }} />
              {search || filterPri !== 'all' ? 'No tasks match your filter' : 'All done! Add a new task above.'}
            </div>
          )}
          {filtered.map(todo => {
            const pri = PRIORITY[todo.priority] || PRIORITY.medium
            const overdue  = isOverdue(todo.due_date, todo.status)
            const dueSoon  = isDueSoon(todo.due_date, todo.status)
            return (
              <div key={todo.id} style={{
                display: 'flex', alignItems: 'center', gap: 14,
                background: 'var(--card)', borderRadius: 18, padding: '14px 16px',
                border: `1.5px solid ${overdue ? 'rgba(239,68,68,0.3)' : dueSoon ? 'rgba(245,158,11,0.3)' : 'var(--glass-border)'}`,
                boxShadow: 'var(--glass-shadow)',
                transition: 'all 0.15s',
                borderLeft: `4px solid ${pri.color}`,
              }}>
                {/* Checkbox */}
                <button onClick={() => complete(todo.id)} style={{
                  width: 24, height: 24, borderRadius: 8, flexShrink: 0,
                  border: `2px solid ${pri.color}`, background: 'transparent',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'all 0.15s',
                }}
                  onMouseEnter={e => { e.currentTarget.style.background = `${pri.color}20` }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                >
                  <Circle size={10} color={pri.color} />
                </button>

                {/* Content */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text)', marginBottom: 3 }}>
                    {todo.title}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    {/* Priority pill */}
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, color: pri.color, background: `${pri.color}14`, borderRadius: 20, padding: '2px 8px' }}>
                      {pri.label}
                    </span>
                    {/* Due date */}
                    {todo.due_date && (
                      <span style={{ fontSize: '0.72rem', fontWeight: 600, color: overdue ? '#ef4444' : dueSoon ? '#f59e0b' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        {overdue ? <AlertTriangle size={11} /> : <Clock size={11} />}
                        {fmtDate(todo.due_date)} · {relTime(todo.due_date)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button onClick={() => openEdit(todo)} style={{ width: 32, height: 32, borderRadius: 10, border: '1px solid var(--glass-border)', background: 'var(--bg)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                    <Edit2 size={13} />
                  </button>
                  <button onClick={() => deleteTodo(todo.id, todo.title)} style={{ width: 32, height: 32, borderRadius: 10, border: '1px solid rgba(239,68,68,0.2)', background: 'rgba(239,68,68,0.05)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {/* Done section */}
        {done.length > 0 && (
          <div>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10, marginTop: 8 }}>
              Completed ({done.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {done.slice(0, 5).map(todo => (
                <div key={todo.id} style={{
                  display: 'flex', alignItems: 'center', gap: 14,
                  background: 'var(--bg)', borderRadius: 16, padding: '11px 14px',
                  border: '1.5px solid var(--glass-border)', opacity: 0.65,
                }}>
                  <button onClick={() => uncomplete(todo.id)} style={{ width: 24, height: 24, borderRadius: 8, border: 'none', background: '#10b981', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Check size={13} color="#fff" strokeWidth={3} />
                  </button>
                  <span style={{ flex: 1, fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-muted)', textDecoration: 'line-through' }}>{todo.title}</span>
                  <button onClick={() => deleteTodo(todo.id, todo.title)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── RIGHT — Reminders ────────────────────────────────────────── */}
      <div style={{ position: 'sticky', top: 96, display: 'flex', flexDirection: 'column', gap: 16 }}>

        {/* Header */}
        <div style={{ ...S.card, padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 36, height: 36, borderRadius: 12, background: 'var(--pastel-yellow)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BellRing size={16} color="#b45309" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text)' }}>Reminders</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{reminders.length} with due dates</div>
            </div>
          </div>

          {/* Alert counts */}
          <div style={{ display: 'flex', gap: 8 }}>
            {[
              { label: 'Overdue', val: reminders.filter(t => isOverdue(t.due_date, t.status)).length, color: '#ef4444', bg: 'var(--pastel-pink)' },
              { label: 'Due soon', val: reminders.filter(t => isDueSoon(t.due_date, t.status)).length, color: '#f59e0b', bg: 'var(--pastel-yellow)' },
            ].map(({ label, val, color, bg }) => (
              <div key={label} style={{ flex: 1, background: bg, borderRadius: 14, padding: '10px 12px', textAlign: 'center' }}>
                <div style={{ fontWeight: 800, fontSize: '1.4rem', color: '#111', lineHeight: 1 }}>{val}</div>
                <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#555', marginTop: 3 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Reminder list */}
        <div style={{ ...S.card, padding: '16px' }}>
          <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text)', marginBottom: 12 }}>Upcoming</div>
          {reminders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              <Clock size={28} style={{ opacity: 0.2, margin: '0 auto 8px' }} />
              No reminders set.<br />Add a due date to a task.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {reminders.map(todo => {
                const overdue = isOverdue(todo.due_date, todo.status)
                const soon    = isDueSoon(todo.due_date, todo.status)
                const pri     = PRIORITY[todo.priority] || PRIORITY.medium
                return (
                  <div key={todo.id} style={{
                    borderRadius: 16, padding: '12px 14px',
                    background: overdue ? 'rgba(239,68,68,0.05)' : soon ? 'rgba(245,158,11,0.05)' : 'var(--bg)',
                    border: `1.5px solid ${overdue ? 'rgba(239,68,68,0.25)' : soon ? 'rgba(245,158,11,0.25)' : 'var(--glass-border)'}`,
                    display: 'flex', alignItems: 'flex-start', gap: 10,
                    cursor: 'pointer', transition: 'all 0.15s',
                  }}
                    onClick={() => openEdit(todo)}
                  >
                    <div style={{
                      width: 8, height: 8, borderRadius: '50%', flexShrink: 0, marginTop: 5,
                      background: overdue ? '#ef4444' : soon ? '#f59e0b' : pri.color,
                      animation: soon ? 'pulse 1.5s ease-in-out infinite' : 'none',
                    }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 3 }}>
                        {todo.title}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: overdue ? '#ef4444' : soon ? '#f59e0b' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        {overdue ? <AlertTriangle size={10} /> : <Calendar size={10} />}
                        {fmtDate(todo.due_date)} · <strong>{relTime(todo.due_date)}</strong>
                      </div>
                    </div>
                    <button onClick={e => { e.stopPropagation(); complete(todo.id) }} style={{
                      width: 26, height: 26, borderRadius: 8, border: 'none',
                      background: 'rgba(16,185,129,0.12)', color: '#10b981',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }} title="Mark done">
                      <Check size={13} />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* To-Do Reminders list */}
        <div style={{ ...S.card, padding: '16px' }}>
          <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text)', marginBottom: 12 }}>To-Do Reminders</div>
          {todoReminders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              <Clock size={28} style={{ opacity: 0.2, margin: '0 auto 8px' }} />
              No to-do reminders set.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {todoReminders.map(todo => {
                const pri = PRIORITY[todo.priority] || PRIORITY.medium
                return (
                  <div key={todo.id} style={{
                    borderRadius: 16, padding: '12px 14px',
                    background: 'var(--bg)',
                    border: '1.5px solid var(--glass-border)',
                    display: 'flex', alignItems: 'center', gap: 10,
                    cursor: 'pointer', transition: 'all 0.15s',
                  }}
                    onClick={() => openEdit(todo)}
                  >
                    <div style={{
                      width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                      background: pri.color,
                    }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {todo.title}
                      </div>
                    </div>
                    <button onClick={e => { e.stopPropagation(); complete(todo.id) }} style={{
                      width: 26, height: 26, borderRadius: 8, border: 'none',
                      background: 'rgba(16,185,129,0.12)', color: '#10b981',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }} title="Mark done">
                      <Check size={13} />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Priority breakdown */}
        <div style={{ ...S.card, padding: '16px' }}>
          <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text)', marginBottom: 12 }}>By priority</div>
          {['high', 'medium', 'low'].map(p => {
            const meta  = PRIORITY[p]
            const count = active.filter(t => t.priority === p).length
            const total = active.length || 1
            return (
              <div key={p} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, fontSize: '0.78rem', fontWeight: 600 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{meta.label}</span>
                  <span style={{ color: meta.color, fontWeight: 700 }}>{count}</span>
                </div>
                <div style={{ height: 6, background: 'var(--bg)', borderRadius: 99, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${(count / total) * 100}%`, background: meta.color, borderRadius: 99, transition: 'width 0.6s ease' }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Edit Modal ─────────────────────────────────────────────────── */}
      {editingId && (
        <div onClick={() => setEditingId(null)} style={{ position: 'fixed', inset: 0, zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(6px)', padding: 16 }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: 'var(--card)', borderRadius: 28, padding: 28, width: '100%', maxWidth: 440,
            border: '1.5px solid var(--glass-border)', boxShadow: 'var(--glass-shadow-lg)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Edit2 size={16} color="var(--accent)" />
                <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text)' }}>Edit Task</span>
              </div>
              <button onClick={() => setEditingId(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}><X size={18} /></button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: 6 }}>Title</label>
                <input value={editForm.title} onChange={e => setEditForm(p => ({ ...p, title: e.target.value }))}
                  style={{ width: '100%', padding: '11px 14px', borderRadius: 14, border: '1.5px solid var(--glass-border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none', fontFamily: 'inherit' }}
                  onFocus={e => e.target.style.borderColor = 'rgba(107,92,231,0.4)'}
                  onBlur={e => e.target.style.borderColor = 'var(--glass-border)'}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: 6 }}>Notes</label>
                <textarea value={editForm.description} onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))}
                  rows={3} placeholder="Optional notes…"
                  style={{ width: '100%', padding: '11px 14px', borderRadius: 14, border: '1.5px solid var(--glass-border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.85rem', outline: 'none', fontFamily: 'inherit', resize: 'none' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: 6 }}>Priority</label>
                  <select value={editForm.priority} onChange={e => setEditForm(p => ({ ...p, priority: e.target.value }))}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 12, border: '1.5px solid var(--glass-border)', background: 'var(--bg)', color: 'var(--text)', fontFamily: 'inherit' }}>
                    <option value="low">🟢 Low</option>
                    <option value="medium">🟡 Medium</option>
                    <option value="high">🔴 High</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: 6 }}>Due Date</label>
                  <input type="datetime-local" value={editForm.due_date} onChange={e => setEditForm(p => ({ ...p, due_date: e.target.value }))}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 12, border: '1.5px solid var(--glass-border)', background: 'var(--bg)', color: 'var(--text)', fontFamily: 'inherit' }} />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button onClick={() => setEditingId(null)} style={{ flex: 1, padding: '11px', borderRadius: 14, border: '1.5px solid var(--glass-border)', background: 'var(--bg)', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.88rem', cursor: 'pointer', fontFamily: 'inherit' }}>
                Cancel
              </button>
              <button onClick={saveEdit} disabled={!editForm.title.trim()} style={{ flex: 2, padding: '11px', borderRadius: 14, border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer', fontFamily: 'inherit' }}>
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`@keyframes floatUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  )
}
