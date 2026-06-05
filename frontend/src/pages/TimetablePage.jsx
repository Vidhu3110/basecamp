import { useState, useEffect, useCallback } from 'react'
import { api } from '../utils/api'
import {
  CalendarClock, Plus, Trash2, ChevronLeft, ChevronRight,
  Clock, BookOpen, Code2, Dumbbell, Coffee, Briefcase, Music, X
} from 'lucide-react'
import SchedulerWidget from './SchedulerWidget'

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
      backgroundColor: (ev.color || '#8b5cf6') + '33',
      borderLeftColor: ev.color || '#8b5cf6',
    }
  }

  const catColor = (cat) => CATEGORIES.find(c => c.label === cat)?.color || '#8b5cf6'

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <CalendarClock className="text-purple-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold text-white">Timetable</h1>
          <p className="text-zinc-400 text-sm">Plan your weekly schedule</p>
        </div>
        <button onClick={openAdd}
          className="ml-auto flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors">
          <Plus size={16} /> Add Block
        </button>
      </div>

      {/* Day selector */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
        {DAYS.map((d, i) => {
          const count = events.filter(e => e.day_of_week === i).length
          return (
            <button key={d} onClick={() => setActiveDow(i)}
              className={`flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-colors flex flex-col items-center gap-0.5
                ${activeDow === i ? 'bg-purple-600 text-white' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'}`}>
              <span>{SHORT_DAYS[i]}</span>
              {count > 0 && <span className={`text-xs ${activeDow === i ? 'text-purple-200' : 'text-zinc-600'}`}>{count}</span>}
            </button>
          )
        })}
      </div>

      <div className="flex gap-6">
        {/* Timeline */}
        <div className="flex-1 relative">
          {/* Hour labels + grid */}
          <div className="relative" style={{ height: `${18 * 64}px` }}>
            {HOURS.map(h => (
              <div key={h} className="absolute w-full flex items-start gap-3" style={{ top: `${(h - 6) * 64}px`, height: '64px' }}>
                <span className="text-zinc-600 text-xs w-14 text-right flex-shrink-0 pt-1">
                  {h % 12 === 0 ? 12 : h % 12}{h < 12 ? ' am' : ' pm'}
                </span>
                <div className="flex-1 border-t border-zinc-800 h-full" />
              </div>
            ))}

            {/* Event blocks */}
            {dayEvents.map(ev => (
              <div key={ev.id}
                onClick={() => openEdit(ev)}
                className="absolute left-[72px] right-0 rounded-lg border-l-4 px-3 py-1 cursor-pointer hover:brightness-110 transition-all"
                style={blockStyle(ev)}>
                <div className="flex items-start justify-between gap-1">
                  <div className="min-w-0">
                    <p className="text-white text-xs font-semibold truncate">{ev.title}</p>
                    <p className="text-zinc-400 text-xs flex items-center gap-1">
                      <Clock size={10} />
                      {fmt12(ev.start_time)} – {fmt12(ev.end_time)}
                    </p>
                  </div>
                  <button onClick={e => { e.stopPropagation(); doDelete(ev.id) }}
                    className="text-zinc-600 hover:text-red-400 transition-colors flex-shrink-0">
                    <X size={12} />
                  </button>
                </div>
                {ev.notes && <p className="text-zinc-500 text-xs mt-0.5 truncate">{ev.notes}</p>}
              </div>
            ))}
          </div>

          {dayEvents.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center text-zinc-600">
                <CalendarClock size={40} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">No blocks for {DAYS[activeDow]}</p>
                <p className="text-xs">Click "Add Block" to schedule something</p>
              </div>
            </div>
          )}
        </div>

        {/* Category legend + summary */}
        <div className="w-48 flex-shrink-0 space-y-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <h3 className="text-white text-sm font-semibold mb-3">Categories</h3>
            <div className="space-y-2">
              {CATEGORIES.map(cat => {
                const Icon = cat.icon
                return (
                  <div key={cat.label} className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
                    <Icon size={13} style={{ color: cat.color }} />
                    <span className="text-zinc-400 text-xs">{cat.label}</span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <h3 className="text-white text-sm font-semibold mb-3">{DAYS[activeDow]}</h3>
            <p className="text-2xl font-bold text-purple-400">{dayEvents.length}</p>
            <p className="text-zinc-500 text-xs">blocks scheduled</p>
            <div className="mt-3 space-y-1">
              {CATEGORIES.filter(c => dayEvents.some(e => e.category === c.label)).map(c => (
                <div key={c.label} className="flex justify-between text-xs">
                  <span style={{ color: c.color }}>{c.label}</span>
                  <span className="text-zinc-500">{dayEvents.filter(e => e.category === c.label).length}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <SchedulerWidget />

      {/* Add/Edit Modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[1100] flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-white font-semibold text-lg">
                {modal.editing_id ? 'Edit Block' : 'Add Block'}
              </h2>
              <button onClick={() => setModal(null)} className="text-zinc-500 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-zinc-400 text-xs block mb-1">Title *</label>
                <input value={modal.title}
                  onChange={e => setModal(m => ({ ...m, title: e.target.value }))}
                  placeholder="e.g. DSA Practice"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500 placeholder-zinc-600" />
              </div>

              <div>
                <label className="text-zinc-400 text-xs block mb-1">Category</label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map(c => (
                    <button key={c.label} onClick={() => setModal(m => ({ ...m, category: c.label }))}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors border
                        ${modal.category === c.label ? 'text-white' : 'bg-transparent text-zinc-400 border-zinc-700 hover:border-zinc-500'}`}
                      style={modal.category === c.label ? { backgroundColor: c.color, borderColor: c.color } : {}}>
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-zinc-400 text-xs block mb-1">Day</label>
                <select value={modal.day_of_week}
                  onChange={e => setModal(m => ({ ...m, day_of_week: Number(e.target.value) }))}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500">
                  {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-zinc-400 text-xs block mb-1">Start</label>
                  <input type="time" value={modal.start_time}
                    onChange={e => setModal(m => ({ ...m, start_time: e.target.value }))}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500" />
                </div>
                <div>
                  <label className="text-zinc-400 text-xs block mb-1">End</label>
                  <input type="time" value={modal.end_time}
                    onChange={e => setModal(m => ({ ...m, end_time: e.target.value }))}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500" />
                </div>
              </div>

              <div>
                <label className="text-zinc-400 text-xs block mb-1">Notes (optional)</label>
                <input value={modal.notes}
                  onChange={e => setModal(m => ({ ...m, notes: e.target.value }))}
                  placeholder="Any extra details…"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500 placeholder-zinc-600" />
              </div>
            </div>

            <div className="flex gap-3 mt-5">
              <button onClick={() => setModal(null)}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-2 rounded-xl text-sm transition-colors">
                Cancel
              </button>
              <button onClick={saveEvent} disabled={saving || !modal.title.trim()}
                className="flex-1 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white py-2 rounded-xl text-sm font-medium transition-colors"
                style={saving ? {} : { backgroundColor: catColor(modal.category) }}>
                {saving ? 'Saving…' : modal.editing_id ? 'Update' : 'Add Block'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
