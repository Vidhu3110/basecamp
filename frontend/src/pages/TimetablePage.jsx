import { useState, useEffect, useCallback } from 'react'
import { api } from '../utils/api'
import {
  CalendarClock, Plus, Trash2, ChevronLeft, ChevronRight,
  Clock, BookOpen, Code2, Dumbbell, Coffee, Briefcase, Music, X
} from 'lucide-react'
import SchedulerWidget from './SchedulerWidget'
import { Card, Button, Input, PageTransition } from '../components/shared'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const CATEGORIES = [
  { label: 'Study',    color: '#8b5cf6', icon: BookOpen },
  { label: 'Code',     color: '#3b82f6', icon: Code2 },
  { label: 'Exercise', color: '#22c55e', icon: Dumbbell },
  { label: 'Break',    color: '#f59e0b', icon: Coffee },
  { label: 'Work',     color: '#ef4444', icon: Briefcase },
  { label: 'Hobby',    color: '#ec4899', icon: Music },
]

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6)  // 6am – 11pm

const fmt12 = (h24) => {
  const [h, m] = h24.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  return `${((h - 1) % 12) + 1}:${String(m).padStart(2, '0')} ${ampm}`
}

const timeToMin = (t) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

const BLANK = { title: '', category: 'Study', start_time: '09:00', end_time: '10:00', notes: '', is_recurring: true, specific_date: '' }

export default function TimetablePage() {
  const [events, setEvents]   = useState([])
  const [activeDow, setActiveDow] = useState(new Date().getDay() === 0 ? 6 : new Date().getDay() - 1)
  const [modal, setModal]     = useState(null)   // null | { ...formData, editing_id? }
  const [saving, setSaving]   = useState(false)

  const load = useCallback(async () => {
    try { setEvents(await api.getTimetable()) } catch {}
  }, [])

  useEffect(() => { load() }, [load])

  const dayEvents = events
    .filter(e => e.day_of_week === activeDow)
    .sort((a, b) => timeToMin(a.start_time) - timeToMin(b.start_time))

  const openAdd = () => setModal({ ...BLANK, day_of_week: activeDow })

  const openEdit = (ev) => setModal({
    title: ev.title, category: ev.category, start_time: ev.start_time,
    end_time: ev.end_time, notes: ev.notes, is_recurring: ev.is_recurring,
    specific_date: ev.specific_date || '', day_of_week: ev.day_of_week,
    editing_id: ev.id
  })

  const saveEvent = async () => {
    if (!modal.title.trim()) return
    setSaving(true)
    try {
      const payload = {
        title: modal.title, category: modal.category,
        color: CATEGORIES.find(c => c.label === modal.category)?.color || '#8b5cf6',
        day_of_week: modal.day_of_week, start_time: modal.start_time,
        end_time: modal.end_time, notes: modal.notes,
        is_recurring: modal.is_recurring, specific_date: modal.specific_date
      }
      if (modal.editing_id) {
        await api.updateTimetableBlock(modal.editing_id, payload)
      } else {
        await api.addTimetableBlock(payload)
      }
      await load()
      setModal(null)
    } catch {}
    setSaving(false)
  }

  const doDelete = async (id) => {
    if (!confirm('Delete this block?')) return
    await api.deleteTimetableBlock(id)
    setEvents(ev => ev.filter(e => e.id !== id))
  }

  // Calculate block top/height in px (1 hour = 60px)
  const blockStyle = (ev) => {
    const startMin = timeToMin(ev.start_time) - 6 * 60  // offset from 6am
    const dur      = timeToMin(ev.end_time) - timeToMin(ev.start_time)
    return {
      top:    `${(startMin / 60) * 64}px`,
      height: `${Math.max((dur / 60) * 64, 32)}px`,
      backgroundColor: (ev.color || '#8b5cf6') + '22',
      borderLeft: `4px solid ${ev.color || '#8b5cf6'}`,
    }
  }

  const catColor = (cat) => CATEGORIES.find(c => c.label === cat)?.color || '#8b5cf6'

  return (
    <PageTransition>
      <div className="p-6 max-w-6xl mx-auto pb-32">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <CalendarClock className="text-[var(--accent)]" size={28} />
            <div>
              <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text)]">Timetable</h1>
              <p className="text-[var(--text-secondary)] text-sm">Plan your weekly schedule</p>
            </div>
          </div>
          <Button onClick={openAdd} variant="primary" className="flex items-center gap-2 py-2">
            <Plus size={16} /> Add Block
          </Button>
        </div>

        {/* Day selector */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-1 scrollbar-thin">
          {DAYS.map((d, i) => {
            const count = events.filter(e => e.day_of_week === i).length
            return (
              <button key={d} onClick={() => setActiveDow(i)}
                className={`flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all flex flex-col items-center gap-0.5 border cursor-pointer
                  ${activeDow === i 
                    ? 'bg-[var(--accent)] text-white border-transparent shadow-lg shadow-[var(--accent)]/20' 
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--glass-hover)] hover:text-[var(--text)]'}`}>
                <span>{SHORT_DAYS[i]}</span>
                {count > 0 && <span className={`text-xs ${activeDow === i ? 'text-[var(--text)]/80' : 'text-[var(--text-muted)]'}`}>{count}</span>}
              </button>
            )
          })}
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Timeline */}
          <div className="flex-1 relative">
            {/* Hour labels + grid */}
            <div className="relative" style={{ height: `${18 * 64}px` }}>
              {HOURS.map(h => (
                <div key={h} className="absolute w-full flex items-start gap-3" style={{ top: `${(h - 6) * 64}px`, height: '64px' }}>
                  <span className="text-[var(--text-muted)] text-xs w-14 text-right flex-shrink-0 pt-1 font-medium font-mono">
                    {h % 12 === 0 ? 12 : h % 12}{h < 12 ? ' am' : ' pm'}
                  </span>
                  <div className="flex-1 border-t border-[var(--border)]/40 h-full" />
                </div>
              ))}

              {/* Event blocks */}
              {dayEvents.map(ev => (
                <div key={ev.id}
                  onClick={() => openEdit(ev)}
                  className="absolute left-[72px] right-0 rounded-xl px-4 py-2 cursor-pointer hover:brightness-110 active:scale-[0.99] transition-all duration-200 shadow-sm border border-[var(--border)]/10"
                  style={blockStyle(ev)}>
                  <div className="flex items-start justify-between gap-1">
                    <div className="min-w-0">
                      <p className="text-[var(--text)] text-xs font-bold truncate">{ev.title}</p>
                      <p className="text-[var(--text-secondary)] text-[10.5px] flex items-center gap-1 mt-1 font-mono">
                        <Clock size={10} />
                        {fmt12(ev.start_time)} – {fmt12(ev.end_time)}
                      </p>
                    </div>
                    <button onClick={e => { e.stopPropagation(); doDelete(ev.id) }}
                      className="text-[var(--text-muted)] hover:text-red-400 transition-colors flex-shrink-0 cursor-pointer bg-transparent border-0">
                      <X size={12} />
                    </button>
                  </div>
                  {ev.notes && <p className="text-[var(--text-secondary)] text-[10.5px] mt-1 truncate">{ev.notes}</p>}
                </div>
              ))}
            </div>

            {dayEvents.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center text-[var(--text-muted)]/50">
                  <CalendarClock size={40} className="mx-auto mb-2 opacity-45 text-[var(--accent)]" />
                  <p className="text-sm font-semibold text-[var(--text-secondary)]">No blocks for {DAYS[activeDow]}</p>
                  <p className="text-xs mt-1 text-[var(--text-muted)]">Click "Add Block" to schedule something</p>
                </div>
              </div>
            )}
          </div>

          {/* Category legend + summary */}
          <div className="w-full lg:w-56 flex-shrink-0 space-y-4">
            <Card hoverable={false} className="bg-[var(--surface)] border border-[var(--border)] p-4 rounded-2xl">
              <h3 className="text-[var(--text)] text-sm font-bold mb-3 font-heading">Categories</h3>
              <div className="space-y-2.5">
                {CATEGORIES.map(cat => {
                  const Icon = cat.icon
                  return (
                    <div key={cat.label} className="flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
                      <Icon size={14} style={{ color: cat.color }} />
                      <span className="text-[var(--text-secondary)] text-xs font-semibold">{cat.label}</span>
                    </div>
                  )
                })}
              </div>
            </Card>

            <Card hoverable={false} className="bg-[var(--surface)] border border-[var(--border)] p-4 rounded-2xl">
              <h3 className="text-[var(--text)] text-sm font-bold mb-3 font-heading">{DAYS[activeDow]}</h3>
              <p className="text-3xl font-black text-[var(--accent)] font-heading">{dayEvents.length}</p>
              <p className="text-[var(--text-secondary)] text-xs font-medium">blocks scheduled</p>
              <div className="mt-4 pt-3 border-t border-[var(--border)] space-y-1.5">
                {CATEGORIES.filter(c => dayEvents.some(e => e.category === c.label)).map(c => (
                  <div key={c.label} className="flex justify-between text-xs font-semibold">
                    <span style={{ color: c.color }}>{c.label}</span>
                    <span className="text-[var(--text-secondary)] font-mono">{dayEvents.filter(e => e.category === c.label).length}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>

        <SchedulerWidget onEventAdded={load} activeDow={activeDow} />

        {/* Add/Edit Modal */}
        {modal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[1100] flex items-center justify-center p-4">
            <div className="glass-l2 w-full max-w-md p-6 relative">
              <button onClick={() => setModal(null)} className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors border-none bg-transparent cursor-pointer">
                <X size={20} />
              </button>
              <h2 className="text-[var(--text)] font-heading font-bold text-lg mb-4">
                {modal.editing_id ? 'Edit Block' : 'Add Block'}
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="text-[var(--text-secondary)] text-xs block mb-1 font-semibold">Title *</label>
                  <Input value={modal.title}
                    onChange={e => setModal(m => ({ ...m, title: e.target.value }))}
                    placeholder="e.g. DSA Practice"
                    className="w-full" />
                </div>

                <div>
                  <label className="text-[var(--text-secondary)] text-xs block mb-1.5 font-semibold">Category</label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map(c => (
                      <button key={c.label} onClick={() => setModal(m => ({ ...m, category: c.label }))}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors border cursor-pointer
                          ${modal.category === c.label 
                            ? 'text-white border-transparent' 
                            : 'bg-transparent text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--text-muted)] hover:text-[var(--text)]'}`}
                        style={modal.category === c.label ? { backgroundColor: c.color } : {}}>
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[var(--text-secondary)] text-xs block mb-1 font-semibold">Day</label>
                  <select value={modal.day_of_week}
                    onChange={e => setModal(m => ({ ...m, day_of_week: Number(e.target.value) }))}
                    className="input w-full cursor-pointer bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-xl py-2 px-3 focus:outline-none focus:border-[var(--accent)]">
                    {DAYS.map((d, i) => <option key={d} value={i} className="bg-[var(--bg-2)] text-[var(--text)]">{d}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[var(--text-secondary)] text-xs block mb-1 font-semibold">Start</label>
                    <Input type="time" value={modal.start_time}
                      onChange={e => setModal(m => ({ ...m, start_time: e.target.value }))}
                      className="w-full cursor-pointer" />
                  </div>
                  <div>
                    <label className="text-[var(--text-secondary)] text-xs block mb-1 font-semibold">End</label>
                    <Input type="time" value={modal.end_time}
                      onChange={e => setModal(m => ({ ...m, end_time: e.target.value }))}
                      className="w-full cursor-pointer" />
                  </div>
                </div>

                <div>
                  <label className="text-[var(--text-secondary)] text-xs block mb-1 font-semibold">Notes (optional)</label>
                  <Input value={modal.notes}
                    onChange={e => setModal(m => ({ ...m, notes: e.target.value }))}
                    placeholder="Any extra details…"
                    className="w-full" />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Button onClick={() => setModal(null)}
                  variant="secondary"
                  className="flex-1 py-2">
                  Cancel
                </Button>
                <button onClick={saveEvent} disabled={saving || !modal.title.trim()}
                  className="flex-1 text-white py-2 rounded-xl text-sm font-semibold transition-all hover:brightness-115 active:scale-[0.98] cursor-pointer disabled:opacity-50 border-none"
                  style={saving ? {} : { backgroundColor: catColor(modal.category) }}>
                  {saving ? 'Saving…' : modal.editing_id ? 'Update' : 'Add Block'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  )
}
