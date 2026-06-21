import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { Plus, Target, Trash2, X, TrendingUp, Calendar } from 'lucide-react'
import { Card, Button, Input, EmptyState, PageTransition } from '../components/shared'

const COLORS = ['#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#06b6d4', '#a855f7']

const EMPTY_FORM = { title: '', target: 100, current: 0, unit: '', deadline: '', color: COLORS[0] }

function ProgressRing({ pct, color, size = 56 }) {
  const r = (size - 8) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (Math.min(pct, 100) / 100) * circ
  return (
    <svg width={size} height={size} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={5} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={color} strokeWidth={5} strokeLinecap="round"
        strokeDasharray={circ} strokeDashoffset={offset}
        style={{ transition: 'stroke-dashoffset 0.5s ease' }}
      />
    </svg>
  )
}

export default function GoalsPage() {
  const toast = useToast()
  const [goals, setGoals] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const load = async () => {
    try {
      const data = await api.getGoals()
      setGoals(Array.isArray(data) ? data : [])
    } catch {
      toast.error('Failed to load goals')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const openAdd = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setShowAdd(true)
  }

  const openEdit = (g) => {
    setEditing(g)
    setForm({
      title: g.title,
      target: g.target,
      current: g.current,
      unit: g.unit || '',
      deadline: g.deadline || '',
      color: g.color || COLORS[0],
    })
    setShowAdd(true)
  }

  const save = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) return
    try {
      if (editing) {
        await api.updateGoal(editing.id, form)
        toast.success('Goal updated')
      } else {
        await api.addGoal(form)
        toast.success('Goal created')
      }
      setShowAdd(false)
      load()
    } catch {
      toast.error('Failed to save goal')
    }
  }

  const remove = async (id) => {
    try {
      await api.deleteGoal(id)
      toast.info('Goal removed')
      load()
    } catch {
      toast.error('Failed to delete goal')
    }
  }

  const bump = async (g, delta) => {
    const next = Math.max(0, (g.current || 0) + delta)
    try {
      await api.updateGoal(g.id, {
        title: g.title,
        target: g.target,
        current: next,
        unit: g.unit || '',
        deadline: g.deadline || '',
        color: g.color || COLORS[0],
      })
      load()
    } catch {
      toast.error('Failed to update progress')
    }
  }

  return (
    <PageTransition>
      <div className="mx-auto flex max-w-content flex-col gap-6 pb-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-5">
          <div>
            <h1 className="text-2xl font-bold text-foreground font-heading">Goals</h1>
            <p className="text-foreground-muted text-sm font-medium">Track interview prep milestones and deadlines</p>
          </div>
          <Button onClick={openAdd} className="gap-1.5 text-xs font-bold shadow-sm">
            <Plus size={16} /> New Goal
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-40 text-foreground-muted text-sm">Loading…</div>
        ) : goals.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No goals yet"
            description="Set targets like “50 Medium LC problems” or “Complete BGP checklist”"
            actionLabel="Add your first goal"
            onAction={openAdd}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {goals.map(g => {
              const pct = g.target ? Math.round((g.current / g.target) * 100) : 0
              const done = g.current >= g.target
              return (
                <Card key={g.id} hoverable className="p-5 flex flex-col gap-4">
                  <div className="flex items-start gap-4">
                    <div className="relative">
                      <ProgressRing pct={pct} color={g.color || COLORS[0]} />
                      <span
                        className="absolute inset-0 flex items-center justify-center text-[0.65rem] font-bold font-mono text-foreground"
                        style={{ transform: 'rotate(90deg)' }}
                      >
                        {Math.min(pct, 999)}%
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-heading font-bold text-foreground truncate">{g.title}</h3>
                      <p className="text-sm text-foreground-muted font-mono mt-0.5">
                        {g.current}{g.unit ? ` ${g.unit}` : ''} / {g.target}{g.unit ? ` ${g.unit}` : ''}
                      </p>
                      {g.deadline && (
                        <p className="text-xs text-foreground-muted flex items-center gap-1 mt-1">
                          <Calendar size={11} /> {g.deadline}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => openEdit(g)} className="icon-btn text-foreground-muted hover:text-foreground" title="Edit">
                        <TrendingUp size={14} />
                      </button>
                      <button onClick={() => remove(g.id)} className="icon-btn text-foreground-muted hover:text-red-400" title="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="h-1.5 rounded-full bg-border overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(pct, 100)}%`, background: g.color || COLORS[0] }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      <Button variant="ghost" size="sm" onClick={() => bump(g, -1)} className="text-xs px-2 h-7">−1</Button>
                      <Button variant="ghost" size="sm" onClick={() => bump(g, 1)} className="text-xs px-2 h-7">+1</Button>
                      <Button variant="ghost" size="sm" onClick={() => bump(g, 5)} className="text-xs px-2 h-7">+5</Button>
                    </div>
                    {done && (
                      <span className="text-xs font-bold text-emerald-500">Complete</span>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        )}

        {showAdd && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[1100] flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
            <form
              className="glass-l2 w-full max-w-md p-6 relative flex flex-col gap-4"
              onClick={e => e.stopPropagation()}
              onSubmit={save}
            >
              <button type="button" onClick={() => setShowAdd(false)} className="absolute top-4 right-4 icon-btn">
                <X size={18} />
              </button>
              <h2 className="font-heading font-bold text-lg text-foreground">{editing ? 'Edit Goal' : 'New Goal'}</h2>

              <div>
                <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-widest block mb-1.5">Title</label>
                <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="50 Medium LC problems" required />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-widest block mb-1.5">Target</label>
                  <Input type="number" min={1} value={form.target} onChange={e => setForm(f => ({ ...f, target: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-widest block mb-1.5">Current</label>
                  <Input type="number" min={0} value={form.current} onChange={e => setForm(f => ({ ...f, current: parseFloat(e.target.value) || 0 }))} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-widest block mb-1.5">Unit (optional)</label>
                  <Input value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))} placeholder="problems" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-widest block mb-1.5">Deadline</label>
                  <Input type="date" value={form.deadline} onChange={e => setForm(f => ({ ...f, deadline: e.target.value }))} />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-foreground-muted uppercase tracking-wider mb-2 block">Color</label>
                <div className="flex flex-wrap gap-2">
                  {COLORS.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, color: c }))}
                      className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110"
                      style={{
                        background: c,
                        borderColor: form.color === c ? 'var(--text)' : 'transparent',
                      }}
                    />
                  ))}
                </div>
              </div>

              <Button type="submit" className="w-full font-bold">{editing ? 'Save Changes' : 'Create Goal'}</Button>
            </form>
          </div>
        )}
      </div>
    </PageTransition>
  )
}