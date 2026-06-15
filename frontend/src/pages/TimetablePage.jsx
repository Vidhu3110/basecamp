import { useState, useEffect, useCallback } from 'react'
import { api, invalidateCache } from '../utils/api'
import { useToast } from '../components/Toast'
import {
  CalendarClock, Plus, Trash2, ChevronLeft, ChevronRight,
  Clock, BookOpen, Code2, Dumbbell, Coffee, Briefcase, Music, X,
  Sparkles, Loader2, Calendar, Award, ArrowRight, Check
} from 'lucide-react'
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

const fmt12 = (h24) => {
  if (!h24) return ''
  const [h, m] = h24.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const displayH = h % 12 === 0 ? 12 : h % 12
  return `${displayH}:${String(m).padStart(2, '0')} ${ampm}`
}

const timeToMin = (t, isEnd = false) => {
  if (!t) return 0
  const [h, m] = t.split(':').map(Number)
  if (isEnd && h === 0 && m === 0) return 24 * 60
  return h * 60 + m
}

const formatDuration = (min) => {
  if (min >= 60) {
    const h = Math.floor(min / 60)
    const m = min % 60
    return m > 0 ? `${h}h ${m}m` : `${h}h`
  }
  return `${min}m`
}

const BLANK = { title: '', category: 'Study', start_time: '09:00', end_time: '10:00', notes: '', is_recurring: true, specific_date: '' }

// Helper to expand multi-day selections for bulk add
const expandDays = (base, selectedDays) => {
  if (!selectedDays || selectedDays.length === 0) return [base]
  return selectedDays.map(d => ({ ...base, day_of_week: d }))
}

export default function TimetablePage() {
  const [events, setEvents]   = useState([])
  const [activeDow, setActiveDow] = useState(new Date().getDay() === 0 ? 6 : new Date().getDay() - 1)
  const [modal, setModal]     = useState(null)   // null | { ...formData, editing_id? }
  const [saving, setSaving]   = useState(false)
  const [now, setNow]         = useState(new Date())
  const [aiInput, setAiInput] = useState('')
  const [aiLoading, setAiLoading] = useState(false)

  // JSON Timetable Import + Sync state (for bulk multi-day JSON submit)
  const [jsonInput, setJsonInput] = useState('')
  const [parsedBlocks, setParsedBlocks] = useState([])
  const [importing, setImporting] = useState(false)
  
  const toast = useToast()

  const load = useCallback(async () => {
    try { setEvents(await api.getTimetable()) } catch {}
  }, [])

  useEffect(() => { load() }, [load])

  // Update time tracker every 60s
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])

  const dayEvents = events
    .filter(e => e.day_of_week === activeDow)
    .sort((a, b) => timeToMin(a.start_time) - timeToMin(b.start_time))

  let startHour = 8
  let endHour = 22
  
  if (dayEvents.length > 0) {
    let minMin = 24 * 60
    let maxMin = 0
    for (const ev of dayEvents) {
      const s = timeToMin(ev.start_time)
      const e = timeToMin(ev.end_time, true)
      if (s < minMin) minMin = s
      if (e > maxMin) maxMin = e
    }
    startHour = Math.max(0, Math.floor(minMin / 60) - 1)
    endHour   = Math.min(24, Math.ceil(maxMin / 60) + 1)
    
    // Ensure minimum vertical grid range of 8 hours
    if (endHour - startHour < 8) {
      endHour = Math.min(24, startHour + 8)
      if (endHour - startHour < 8) {
        startHour = Math.max(0, endHour - 8)
      }
    }
  }

  const hoursList = Array.from({ length: endHour - startHour }, (_, i) => startHour + i)

  // Overlap clustering logic for side-by-side grid positioning
  const clusters = []
  for (const ev of dayEvents) {
    let placed = false
    for (const cluster of clusters) {
      const overlaps = cluster.some(cEv => {
        const aStart = timeToMin(cEv.start_time)
        const aEnd = timeToMin(cEv.end_time, true)
        const bStart = timeToMin(ev.start_time)
        const bEnd = timeToMin(ev.end_time, true)
        return bStart < aEnd && aStart < bEnd
      })
      if (overlaps) {
        cluster.push(ev)
        placed = true
        break
      }
    }
    if (!placed) {
      clusters.push([ev])
    }
  }

  const eventLayouts = {}
  for (const cluster of clusters) {
    cluster.sort((a, b) => timeToMin(a.start_time) - timeToMin(b.start_time))
    const columns = []
    for (const ev of cluster) {
      let colIndex = -1
      for (let i = 0; i < columns.length; i++) {
        const colHasOverlap = columns[i].some(cEv => {
          const aStart = timeToMin(cEv.start_time)
          const aEnd = timeToMin(cEv.end_time, true)
          const bStart = timeToMin(ev.start_time)
          const bEnd = timeToMin(ev.end_time, true)
          return bStart < aEnd && aStart < bEnd
        })
        if (!colHasOverlap) {
          colIndex = i
          break
        }
      }
      if (colIndex === -1) {
        columns.push([ev])
        colIndex = columns.length - 1
      } else {
        columns[colIndex].push(ev)
      }
      eventLayouts[ev.id] = { col: colIndex, totalCols: 0 }
    }
    for (const ev of cluster) {
      eventLayouts[ev.id].totalCols = columns.length
    }
  }

  const openAdd = () => setModal({ ...BLANK, day_of_week: activeDow, selectedDays: [activeDow] })

  const openEdit = (ev) => setModal({
    title: ev.title, category: ev.category, start_time: ev.start_time,
    end_time: ev.end_time, notes: ev.notes, is_recurring: ev.is_recurring,
    specific_date: ev.specific_date || '', day_of_week: ev.day_of_week,
    editing_id: ev.id, selectedDays: [ev.day_of_week]
  })

  const toggleDay = (dow) => {
    setModal(m => {
      if (m.editing_id) return m // edits are single day
      const cur = m.selectedDays || [m.day_of_week]
      const next = cur.includes(dow) ? cur.filter(d => d !== dow) : [...cur, dow].sort()
      return { ...m, selectedDays: next.length ? next : [dow], day_of_week: next[0] || dow }
    })
  }

  const saveEvent = async () => {
    if (!modal.title.trim()) return
    setSaving(true)
    try {
      const categoryColor = CATEGORIES.find(c => c.label === modal.category)?.color || '#8b5cf6'
      const base = {
        title: modal.title, category: modal.category,
        color: categoryColor,
        start_time: modal.start_time,
        end_time: modal.end_time, notes: modal.notes,
        is_recurring: modal.is_recurring, specific_date: modal.specific_date
      }

      if (modal.editing_id) {
        await api.updateTimetableBlock(modal.editing_id, { ...base, day_of_week: modal.day_of_week })
        toast.success(`Block "${modal.title}" updated`)
      } else {
        const daysToUse = (modal.selectedDays && modal.selectedDays.length > 0) ? modal.selectedDays : [modal.day_of_week]
        const payloads = daysToUse.map(d => ({ ...base, day_of_week: d }))

        if (payloads.length === 1) {
          await api.addTimetableBlock(payloads[0])
          toast.success(`Block "${modal.title}" scheduled for ${DAYS[daysToUse[0]]}`)
        } else {
          // Use bulk for multiple days at once
          const res = await api.bulkAddTimetable(payloads)
          toast.success(`${res.added || payloads.length} blocks added across ${daysToUse.length} days`)
        }
      }
      await load()
      setModal(null)
    } catch (err) {
      toast.error(err.message || 'Failed to save schedule block(s)')
    }
    setSaving(false)
  }

  const doDelete = async (id) => {
    if (!confirm('Delete this block?')) return
    try {
      await api.deleteTimetableBlock(id)
      setEvents(ev => ev.filter(e => e.id !== id))
      if (modal?.editing_id === id) {
        setModal(null)
      }
      toast.success('Block deleted successfully')
    } catch {
      toast.error('Failed to delete block')
    }
  }

  const handleAISubmit = async (e) => {
    e.preventDefault()
    if (!aiInput.trim()) return
    setAiLoading(true)
    try {
      const promptText = `On ${DAYS[activeDow]}, ${aiInput.trim()}`
      const res = await api.quickEntry(promptText)
      if (res && res.results && res.results.length > 0) {
        const firstResult = res.results[0]
        if (firstResult.error) {
          toast.error(firstResult.label || "AI failed to add timetable block")
        } else {
          toast.success(firstResult.label || "Added schedule via AI ✨")
          setAiInput('')
          await load()
        }
      } else if (res && res.message) {
        toast.error(res.message)
      } else {
        toast.error("Could not parse schedule instruction. Try being more specific.")
      }
    } catch (err) {
      toast.error(err.message || "AI scheduling failed.")
    } finally {
      setAiLoading(false)
    }
  }

  // Parse user-submitted JSON timetable (supports single day_of_week or "days": [0,1..] for multi)
  const parseJsonInput = () => {
    if (!jsonInput.trim()) {
      setParsedBlocks([])
      return
    }
    try {
      const raw = JSON.parse(jsonInput)
      if (!Array.isArray(raw)) throw new Error('JSON must be an array of timetable blocks')

      const expanded = []
      for (const item of raw) {
        if (!item.title || !item.start_time || !item.end_time) continue
        const base = {
          title: String(item.title).trim(),
          category: item.category || 'Study',
          color: item.color || (CATEGORIES.find(c => c.label === (item.category||'Study'))?.color || '#8b5cf6'),
          start_time: item.start_time,
          end_time: item.end_time,
          notes: item.notes || '',
          is_recurring: item.is_recurring !== false,
          specific_date: item.specific_date || ''
        }
        if (Array.isArray(item.days) && item.days.length) {
          item.days.forEach(d => expanded.push({ ...base, day_of_week: Number(d) }))
        } else if (typeof item.day_of_week === 'number') {
          expanded.push({ ...base, day_of_week: item.day_of_week })
        } else {
          // default to current active day if omitted
          expanded.push({ ...base, day_of_week: activeDow })
        }
      }
      setParsedBlocks(expanded)
      toast.success(`${expanded.length} block(s) parsed from JSON`)
    } catch (e) {
      setParsedBlocks([])
      toast.error('Invalid JSON: ' + (e.message || 'Check format'))
    }
  }

  const syncTimetableFromJson = async () => {
    if (parsedBlocks.length === 0) return
    setImporting(true)
    try {
      const res = await api.bulkAddTimetable(parsedBlocks)
      const added = res?.added || parsedBlocks.length
      toast.success(`Synced & added ${added} timetable blocks!`)
      setJsonInput('')
      setParsedBlocks([])
      await load()
    } catch (err) {
      toast.error(err.message || 'Failed to sync timetable from JSON')
    } finally {
      setImporting(false)
    }
  }

  // Support file upload for JSON timetable
  const handleJsonFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = String(ev.target.result || '')
      setJsonInput(text)
      // auto parse after load
      setTimeout(() => {
        try {
          const raw = JSON.parse(text)
          // reuse parse logic by temporarily setting and calling
          setJsonInput(text)
          // trigger parse
          const evt = { target: { value: text } }
          // simple re-parse
          parseJsonInputFromText(text)
        } catch {}
      }, 10)
    }
    reader.readAsText(file)
    e.target.value = '' // reset input
  }

  const parseJsonInputFromText = (text) => {
    if (!text.trim()) { setParsedBlocks([]); return }
    try {
      const raw = JSON.parse(text)
      if (!Array.isArray(raw)) throw new Error('Must be array')
      const expanded = []
      for (const item of raw) {
        if (!item.title || !item.start_time || !item.end_time) continue
        const base = {
          title: String(item.title).trim(), category: item.category || 'Study',
          color: item.color || (CATEGORIES.find(c => c.label === (item.category||'Study'))?.color || '#8b5cf6'),
          start_time: item.start_time, end_time: item.end_time,
          notes: item.notes || '', is_recurring: item.is_recurring !== false, specific_date: item.specific_date || ''
        }
        if (Array.isArray(item.days) && item.days.length) {
          item.days.forEach(d => expanded.push({ ...base, day_of_week: Number(d) }))
        } else if (typeof item.day_of_week === 'number') {
          expanded.push({ ...base, day_of_week: item.day_of_week })
        } else {
          expanded.push({ ...base, day_of_week: activeDow })
        }
      }
      setParsedBlocks(expanded)
      toast.success(`${expanded.length} block(s) parsed`)
    } catch (e) {
      setParsedBlocks([])
      toast.error('Bad JSON file: ' + e.message)
    }
  }

  const blockStyle = (ev, layout) => {
    const startMin = timeToMin(ev.start_time) - startHour * 60
    const dur      = timeToMin(ev.end_time, true) - timeToMin(ev.start_time)
    const totalCols = layout?.totalCols || 1
    const col = layout?.col || 0

    return {
      top:    `${(startMin / 60) * 96}px`,
      height: `${Math.max((dur / 60) * 96, 36)}px`, // clamp to 36px min height for short blocks
      left:   `calc(68px + (100% - 68px) * ${col} / ${totalCols})`,
      width:  `calc((100% - 68px) / ${totalCols} - 6px)`,
      backgroundColor: (ev.color || '#8b5cf6') + '15', // 10% opacity pastel
      borderLeft: `4px solid ${ev.color || '#8b5cf6'}`,
      color: ev.color, // accent color text
    }
  }

  const catColor = (cat) => CATEGORIES.find(c => c.label === cat)?.color || '#8b5cf6'

  // Calculate current time line coordinates
  const nowDow = now.getDay() === 0 ? 6 : now.getDay() - 1
  const isTodayActive = nowDow === activeDow
  const currentHour = now.getHours()
  const currentMin = now.getMinutes()
  const currentTotalMin = currentHour * 60 + currentMin
  const isCurrentTimeInRange = currentHour >= startHour && currentHour < endHour
  const currentTimeTop = isTodayActive && isCurrentTimeInRange
    ? (((currentTotalMin - startHour * 60) / 60) * 96)
    : -1

  // Calculate stats for overview
  const totalDurationMin = dayEvents.reduce((sum, ev) => {
    return sum + (timeToMin(ev.end_time, true) - timeToMin(ev.start_time))
  }, 0)

  return (
    <PageTransition>
      <div className="p-6 max-w-7xl mx-auto pb-32">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center bg-[var(--accent)]/10 text-[var(--accent)]">
              <CalendarClock size={22} />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text)]">Weekly Timetable</h1>
              <p className="text-[var(--text-secondary)] text-sm">Organize your days and schedule blocks with AI assistance</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => {
              const prev = activeDow === 0 ? 6 : activeDow - 1
              setActiveDow(prev)
              setModal(null)
            }} variant="glass" className="w-9 h-9 p-0 flex items-center justify-center">
              <ChevronLeft size={16} />
            </Button>
            <span className="text-xs font-bold w-24 text-center text-[var(--text-secondary)] font-heading uppercase tracking-wider">
              {DAYS[activeDow]}
            </span>
            <Button onClick={() => {
              const next = activeDow === 6 ? 0 : activeDow + 1
              setActiveDow(next)
              setModal(null)
            }} variant="glass" className="w-9 h-9 p-0 flex items-center justify-center">
              <ChevronRight size={16} />
            </Button>
            <Button onClick={openAdd} variant="primary" className="flex items-center gap-2 py-2 text-xs font-bold px-4 ml-2">
              <Plus size={14} /> Add Block
            </Button>
            {dayEvents.length > 0 && (
              <Button 
                onClick={async () => {
                  // Force fresh data from server (bypass cache) + fallback
                  invalidateCache('/timetable')
                  let currentDayEvents = []
                  try {
                    const all = await api.getTimetable()
                    currentDayEvents = all.filter(e => e.day_of_week === activeDow)
                  } catch {
                    currentDayEvents = dayEvents // fallback to what was rendered
                  }

                  if (currentDayEvents.length === 0) {
                    toast.info('No blocks to clear')
                    await load()
                    return
                  }

                  if (!confirm(`Clear all ${currentDayEvents.length} blocks for ${DAYS[activeDow]}?`)) return

                  for (const ev of currentDayEvents) {
                    try { await api.deleteTimetableBlock(ev.id) } catch {}
                  }
                  await load()
                  toast.success(`Cleared ${DAYS[activeDow]}`)
                }} 
                variant="glass" className="text-xs py-1.5 px-3 text-rose-400 hover:text-rose-500"
              >
                Clear Day
              </Button>
            )}

            {events.length > 0 && (
              <Button 
                onClick={async () => {
                  // Force fresh data from server to bypass any cache staleness
                  invalidateCache('/timetable')
                  let allEvents = []
                  try {
                    allEvents = await api.getTimetable()
                  } catch {
                    allEvents = events
                  }

                  if (allEvents.length === 0) {
                    toast.info('No blocks to clear')
                    await load()
                    return
                  }

                  if (!confirm(`Clear ALL ${allEvents.length} timetable blocks across EVERY day? This cannot be undone.`)) return

                  for (const ev of allEvents) {
                    try { await api.deleteTimetableBlock(ev.id) } catch {}
                  }
                  await load()
                  toast.success('All timetable blocks cleared')
                }} 
                variant="glass" className="text-xs py-1.5 px-3 text-rose-500 hover:text-rose-600 font-bold"
              >
                Clear Everything
              </Button>
            )}
          </div>
        </div>

        {/* Week Selector Strip */}
        <div className="flex gap-2 mb-6 overflow-x-auto py-1.5 scrollbar-hide select-none max-w-full">
          {DAYS.map((d, i) => {
            const count = events.filter(e => e.day_of_week === i).length
            const isActive = activeDow === i
            return (
              <button 
                key={d} 
                onClick={() => {
                  setActiveDow(i)
                  setModal(null)
                }}
                className={`flex-1 min-w-[85px] py-2.5 rounded-2xl text-xs font-bold transition-all border cursor-pointer flex flex-col items-center justify-center gap-1.5
                  ${isActive 
                    ? 'bg-[var(--accent)] text-background border-transparent shadow-lg shadow-[var(--accent)]/15 font-bold scale-[1.02]' 
                    : 'bg-[var(--glass)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--glass-hover)] hover:text-[var(--text)] font-semibold'}`}
              >
                <span className="opacity-70 text-[10px] uppercase font-bold tracking-wider">{SHORT_DAYS[i]}</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-black">{d}</span>
                  {count > 0 && (
                    <span className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-full ${
                      isActive ? 'bg-background/25 text-background' : 'bg-white/5 border border-white/10 text-[var(--text-muted)]'
                    }`}>
                      {count}
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>

        {/* Split Page Workspace Layout */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          
          {/* Main Hourly Timeline Grid — beautified glass + refined spacing */}
          <div className="flex-1 w-full bg-[var(--surface)] border border-[var(--border)] rounded-[32px] p-6 shadow-xl relative min-h-[500px] backdrop-blur-sm">
            <div className="flex items-center justify-between border-b border-[var(--border)]/30 pb-4 mb-4 select-none">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-lg bg-teal-400/10 flex items-center justify-center">
                  <Calendar size={13} className="text-teal-400" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] font-heading">
                  Schedule Timeline
                </span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-[var(--glass)] border border-[var(--border)]/40 text-[var(--text-muted)]">
                {startHour === 12 ? '12 PM' : startHour === 0 ? '12 AM' : startHour > 12 ? `${startHour-12} PM` : `${startHour} AM`} – {endHour === 12 ? '12 PM' : endHour === 24 ? '12 AM' : endHour > 12 ? `${endHour-12} PM` : `${endHour} AM`}
              </span>
            </div>

            {/* Grid Container */}
            <div className="relative" style={{ height: `${(endHour - startHour) * 96}px` }}>
              
              {/* Hour Grid Lines */}
              {hoursList.map(h => (
                <div key={h} className="absolute w-full flex items-start gap-4" style={{ top: `${(h - startHour) * 96}px`, height: '96px' }}>
                  <span className="text-[var(--text-muted)] text-[10px] w-12 text-right flex-shrink-0 pt-0.5 font-bold font-mono">
                    {h === 12 ? '12:00 PM' : h === 0 ? '12:00 AM' : h > 12 ? `${h - 12}:00 PM` : `${h}:00 AM`}
                  </span>
                  <div className="flex-1 border-t border-[var(--border)]/30 h-full" />
                </div>
              ))}

              {/* Dynamic Red Current-Time Line */}
              {currentTimeTop >= 0 && (
                <div className="absolute left-0 right-0 flex items-center z-20 pointer-events-none group animate-fade-in" style={{ top: `${currentTimeTop}px` }}>
                  <div className="text-rose-500 font-mono text-[9px] font-bold bg-rose-500/10 px-1.5 py-0.5 rounded-lg border border-rose-500/20 mr-2 shadow-sm shrink-0">
                    {now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                  </div>
                  <div className="w-2.5 h-2.5 rounded-full bg-rose-500 -ml-1 border-2 border-[var(--surface)] shadow shrink-0" />
                  <div className="flex-1 border-t-2 border-rose-500 border-dashed" />
                </div>
              )}

              {/* Scheduled Event Cards */}
              {dayEvents.map(ev => {
                const layout = eventLayouts[ev.id]
                const isShort = timeToMin(ev.end_time, true) - timeToMin(ev.start_time) < 45
                const isActive = modal?.editing_id === ev.id
                const categoryIcon = CATEGORIES.find(c => c.label === ev.category)?.icon || BookOpen
                const IconComponent = categoryIcon

                return (
                  <div key={ev.id}
                    onClick={() => openEdit(ev)}
                    className={`absolute rounded-2xl cursor-pointer hover:brightness-110 active:scale-[0.99] transition-all duration-300 shadow-md border hover:shadow-lg flex flex-col justify-between overflow-hidden group select-none
                      ${isActive 
                        ? 'border-2 border-[var(--accent)] shadow-2xl ring-4 ring-[var(--accent)]/10 z-10' 
                        : 'border-[var(--border)]/40 hover:border-teal-500/30'}`}
                    style={blockStyle(ev, layout)}
                  >
                    <div className={`flex items-start justify-between gap-1.5 h-full min-w-0 ${isShort ? 'p-2' : 'p-3'}`}>
                      <div className="flex gap-2.5 min-w-0 flex-1 h-full items-center">
                        {/* Circular category icon badge */}
                        <div 
                          className={`rounded-xl flex items-center justify-center shrink-0 shadow-sm ${isShort ? 'w-6 h-6' : 'w-7 h-7'}`}
                          style={{ backgroundColor: `${ev.color}25` }}
                        >
                          <IconComponent size={isShort ? 11 : 13} style={{ color: ev.color }} />
                        </div>
                        <div className="min-w-0 flex-1">
                          {isShort ? (
                            <p className="text-[var(--text)] text-[11px] font-bold truncate leading-none mt-0.5">
                              {ev.title} 
                              <span className="text-[var(--text-secondary)] font-semibold ml-2 font-mono text-[9px] opacity-75">
                                {fmt12(ev.start_time)}
                              </span>
                            </p>
                          ) : (
                            <>
                              <p className="text-[var(--text)] text-xs font-bold truncate leading-snug">{ev.title}</p>
                              <p className="text-[var(--text-secondary)] text-[10px] flex items-center gap-1 mt-1 font-mono font-medium opacity-80">
                                <Clock size={10} style={{ color: ev.color }} />
                                {fmt12(ev.start_time)} – {fmt12(ev.end_time)}
                              </p>
                            </>
                          )}
                          {!isShort && ev.notes && (
                            <p className="text-[var(--text-muted)] text-[10px] mt-1.5 truncate leading-normal opacity-90 font-sans italic">
                              {ev.notes}
                            </p>
                          )}
                        </div>
                      </div>
                      
                      <button 
                        onClick={e => { e.stopPropagation(); doDelete(ev.id) }}
                        className={`text-[var(--text-muted)] hover:text-rose-400 p-1 rounded hover:bg-white/5 transition-all flex-shrink-0 cursor-pointer bg-transparent border-0 opacity-0 group-hover:opacity-100 focus:opacity-100 ${isShort ? '-mt-1' : ''}`}
                        title="Delete block"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            {dayEvents.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-6">
                <div className="text-center text-[var(--text-muted)]/50 select-none max-w-xs">
                  <CalendarClock size={44} className="mx-auto mb-3 opacity-40 text-teal-400 animate-pulse" />
                  <p className="text-sm font-semibold text-[var(--text-secondary)]">No blocks scheduled for {DAYS[activeDow]}</p>
                  <p className="text-xs mt-1 text-[var(--text-muted)]">Click "Add Block" or type in the AI Scheduler on the right to start organizing!</p>
                </div>
              </div>
            )}
          </div>

          {/* Interactive Right Workspace Column */}
          <div className="w-full lg:w-96 flex-shrink-0 space-y-4">
            {modal ? (
              /* Add/Edit Schedule Card Form */
              <Card hoverable={false} className="bg-[var(--surface)] border border-[var(--border)] p-6 rounded-[32px] relative shadow-2xl space-y-4 flex flex-col select-none">
                <div className="flex justify-between items-center border-b border-[var(--border)]/40 pb-3">
                  <h2 className="text-[var(--text)] font-heading font-bold text-base flex items-center gap-2">
                    {modal.editing_id ? (
                      <span className="flex items-center gap-1.5"><Clock size={16} className="text-teal-400" /> Edit Schedule</span>
                    ) : (
                      <span className="flex items-center gap-1.5"><Plus size={16} className="text-teal-400" /> Add Schedule</span>
                    )}
                  </h2>
                  <button onClick={() => setModal(null)} className="text-[var(--text-muted)] hover:text-[var(--text)] p-1 transition-colors border-none bg-transparent cursor-pointer">
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Title */}
                  <div>
                    <label className="text-[var(--text-secondary)] text-[10px] uppercase tracking-wider block mb-1 font-bold">Event Title *</label>
                    <Input 
                      value={modal.title}
                      onChange={e => setModal(m => ({ ...m, title: e.target.value }))}
                      placeholder="New event title"
                      className="w-full text-xs py-2.5 bg-[var(--glass)] border-[var(--border)] font-sans placeholder:text-foreground-muted"
                      autoFocus
                    />
                  </div>

                  {/* Day Select - Multi-day support for new blocks (beautified chips) */}
                  <div>
                    <label className="text-[var(--text-secondary)] text-[10px] uppercase tracking-wider block mb-1 font-bold">
                      {modal.editing_id ? 'Schedule Day' : 'Schedule Days (select multiple for bulk add)'}
                    </label>
                    {modal.editing_id ? (
                      <select 
                        value={modal.day_of_week}
                        onChange={e => setModal(m => ({ ...m, day_of_week: Number(e.target.value), selectedDays: [Number(e.target.value)] }))}
                        className="w-full cursor-pointer bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-xl py-2 px-3 text-xs font-semibold focus:outline-none focus:border-[var(--accent)]"
                      >
                        {DAYS.map((d, i) => (
                          <option key={d} value={i} className="bg-[var(--bg-2)] text-[var(--text)]">{d}</option>
                        ))}
                      </select>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {DAYS.map((d, i) => {
                          const selected = (modal.selectedDays || []).includes(i)
                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() => toggleDay(i)}
                              className={`px-3 py-1 text-[10px] font-bold rounded-xl border transition-all cursor-pointer ${selected 
                                ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm' 
                                : 'bg-[var(--glass)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]/40 hover:text-[var(--text)]'}`}
                            >
                              {SHORT_DAYS[i]}
                            </button>
                          )
                        })}
                        <button
                          type="button"
                          onClick={() => setModal(m => ({ ...m, selectedDays: [0,1,2,3,4] }))}
                          className="ml-1 px-2 py-1 text-[9px] rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)]/40 transition"
                          title="Weekdays only"
                        >
                          Weekdays
                        </button>
                        <button
                          type="button"
                          onClick={() => setModal(m => ({ ...m, selectedDays: [5,6] }))}
                          className="px-2 py-1 text-[9px] rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)]/40 transition"
                          title="Weekend only"
                        >
                          Weekend
                        </button>
                      </div>
                    )}
                    {!modal.editing_id && (modal.selectedDays || []).length > 1 && (
                      <p className="text-[9px] text-teal-400 mt-1 font-medium">Will create the block on { (modal.selectedDays || []).length } days at once</p>
                    )}
                  </div>

                  {/* Time Range Select */}
                  <div className="grid grid-cols-2 gap-3 items-center">
                    <div>
                      <label className="text-[var(--text-secondary)] text-[10px] uppercase tracking-wider block mb-1 font-bold">Start Time</label>
                      <Input 
                        type="time" 
                        value={modal.start_time}
                        onChange={e => setModal(m => ({ ...m, start_time: e.target.value }))}
                        className="w-full cursor-pointer text-xs py-2 bg-[var(--glass)] border-[var(--border)] font-mono" 
                      />
                    </div>
                    <div>
                      <label className="text-[var(--text-secondary)] text-[10px] uppercase tracking-wider block mb-1 font-bold">End Time</label>
                      <Input 
                        type="time" 
                        value={modal.end_time}
                        onChange={e => setModal(m => ({ ...m, end_time: e.target.value }))}
                        className="w-full cursor-pointer text-xs py-2 bg-[var(--glass)] border-[var(--border)] font-mono" 
                      />
                    </div>
                  </div>

                  {/* Category circular color selector */}
                  <div>
                    <label className="text-[var(--text-secondary)] text-[10px] uppercase tracking-wider block mb-2 font-bold">Category Color</label>
                    <div className="flex items-center gap-3">
                      {CATEGORIES.map(c => {
                        const isSel = modal.category === c.label
                        return (
                          <button
                            key={c.label}
                            type="button"
                            onClick={() => setModal(m => ({ ...m, category: c.label }))}
                            className={`w-6 h-6 rounded-full cursor-pointer transition-all border-2 border-transparent relative flex items-center justify-center`}
                            style={{ backgroundColor: c.color }}
                            title={c.label}
                          >
                            {isSel && (
                              <div className="absolute inset-0 rounded-full border-2 border-[var(--surface)] scale-75" />
                            )}
                          </button>
                        )
                      })}
                      <span className="text-[10px] font-extrabold uppercase tracking-wide text-foreground-muted ml-1 font-sans">
                        {modal.category}
                      </span>
                    </div>
                  </div>

                  {/* Description / Notes */}
                  <div>
                    <label className="text-[var(--text-secondary)] text-[10px] uppercase tracking-wider block mb-1 font-bold">Description / Notes</label>
                    <textarea 
                      value={modal.notes}
                      onChange={e => setModal(m => ({ ...m, notes: e.target.value }))}
                      placeholder="Add description or notes…"
                      rows={3}
                      className="w-full text-xs py-2 px-3 bg-[var(--glass)] border border-[var(--border)] rounded-xl outline-none focus:border-[var(--accent)] transition-all font-sans placeholder:text-foreground-muted resize-none"
                    />
                  </div>
                </div>

                {/* Form controls */}
                <div className="flex gap-3 pt-3 border-t border-[var(--border)]/45">
                  <Button 
                    onClick={() => setModal(null)}
                    variant="secondary"
                    className="flex-1 py-2 text-xs font-bold"
                  >
                    Cancel
                  </Button>
                  <button 
                    onClick={saveEvent} 
                    disabled={saving || !modal.title.trim()}
                    className="flex-grow-[2] text-white py-2 rounded-xl text-xs font-bold transition-all hover:brightness-115 active:scale-[0.98] cursor-pointer disabled:opacity-50 border-none flex items-center justify-center gap-1.5 shadow-sm"
                    style={saving ? {} : { backgroundColor: catColor(modal.category) }}
                  >
                    {saving ? <Loader2 size={12} className="animate-spin" /> : modal.editing_id ? <Check size={12} /> : <Plus size={12} />}
                    {saving ? 'Saving…' : modal.editing_id ? 'Save Changes' : 'Save Block'}
                  </button>
                </div>
                
                {modal.editing_id && (
                  <div className="pt-2 border-t border-[var(--border)]/20 mt-1">
                    <button
                      onClick={() => doDelete(modal.editing_id)}
                      className="w-full py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl text-xs font-bold border border-rose-500/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 size={12} /> Delete Block
                    </button>
                  </div>
                )}
              </Card>
            ) : (
              /* Overview Stats & AI Quick Scheduler Panel */
              <div className="space-y-4 select-none">
                {/* Statistics Overview Card */}
                <Card hoverable={false} className="bg-[var(--surface)] border border-[var(--border)] p-5 rounded-[32px] shadow-xl space-y-4">
                  <div className="border-b border-[var(--border)]/40 pb-2.5">
                    <h3 className="text-[var(--text)] text-sm font-heading font-bold flex items-center gap-2">
                      <Award size={16} className="text-teal-400" />
                      <span>{DAYS[activeDow]} Overview</span>
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-[var(--glass)] border border-[var(--border)]/40 p-3 rounded-2xl text-center">
                      <p className="text-2xl font-black text-[var(--accent)] font-heading leading-tight">{dayEvents.length}</p>
                      <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider mt-0.5">Blocks</p>
                    </div>
                    <div className="bg-[var(--glass)] border border-[var(--border)]/40 p-3 rounded-2xl text-center">
                      <p className="text-2xl font-black text-teal-400 font-heading leading-tight">{formatDuration(totalDurationMin)}</p>
                      <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider mt-0.5">Scheduled</p>
                    </div>
                  </div>

                  {/* Category Breakdown Progress Bars */}
                  <div className="space-y-2.5 pt-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted">Time Distribution</p>
                    {dayEvents.length > 0 ? (
                      <div className="space-y-2 max-h-48 overflow-y-auto scrollbar-hide">
                        {CATEGORIES.filter(c => dayEvents.some(e => e.category === c.label)).map(c => {
                          const catCount = dayEvents.filter(e => e.category === c.label).length
                          const catTotalMin = dayEvents.filter(e => e.category === c.label).reduce((sum, ev) => {
                            return sum + (timeToMin(ev.end_time, true) - timeToMin(ev.start_time))
                          }, 0)
                          const percentage = Math.min(100, Math.round((catTotalMin / Math.max(totalDurationMin, 1)) * 100))
                          return (
                            <div key={c.label} className="space-y-1">
                              <div className="flex justify-between text-[11px] font-semibold">
                                <span className="flex items-center gap-1.5" style={{ color: c.color }}>
                                  <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: c.color }} />
                                  {c.label}
                                </span>
                                <span className="text-[var(--text-secondary)] font-mono">{catCount}x ({formatDuration(catTotalMin)})</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[var(--border)]/20 overflow-hidden">
                                <div className="h-full rounded-full transition-all duration-500" style={{ backgroundColor: c.color, width: `${percentage}%` }} />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="text-[10px] text-foreground-muted italic">No schedule data to display</p>
                    )}
                  </div>
                </Card>

                {/* AI Assistant Quick Scheduler Card */}
                <Card hoverable={false} className="bg-[var(--surface)] border border-[var(--border)] p-5 rounded-[32px] shadow-xl space-y-4">
                  <div className="border-b border-[var(--border)]/40 pb-2.5">
                    <h3 className="text-[var(--text)] text-sm font-heading font-bold flex items-center gap-1.5">
                      <Sparkles size={16} className="text-amber-400" />
                      <span>AI Schedule Assistant</span>
                    </h3>
                  </div>

                  <form onSubmit={handleAISubmit} className="space-y-3.5">
                    <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed font-sans font-medium">
                      Instruct AI in natural language to block time (e.g. study, work, exercise):
                    </p>
                    
                    <div className="relative">
                      <textarea
                        value={aiInput}
                        onChange={e => setAiInput(e.target.value)}
                        placeholder="e.g. add gym block at 6 PM for 1 hour"
                        rows={2}
                        className="w-full text-xs py-2 px-3 pr-8 bg-[var(--glass)] border border-[var(--border)] rounded-xl outline-none focus:border-[var(--accent)] transition-all font-sans placeholder:text-foreground-muted resize-none"
                      />
                      <button 
                        type="submit" 
                        disabled={aiLoading || !aiInput.trim()}
                        className="absolute right-2.5 bottom-2.5 text-[var(--accent)] hover:brightness-110 disabled:opacity-30 cursor-pointer bg-transparent border-none p-1 transition-all"
                      >
                        {aiLoading ? (
                          <Loader2 size={14} className="animate-spin text-[var(--accent)]" />
                        ) : (
                          <ArrowRight size={14} />
                        )}
                      </button>
                    </div>

                    {/* Example click tags */}
                    <div className="space-y-1.5">
                      <p className="text-[9px] font-bold uppercase tracking-wider text-foreground-muted">Suggested prompts:</p>
                      <div className="flex flex-wrap gap-1">
                        {[
                          "Gym at 7:00 AM for 1h",
                          "Code Study at 10 AM",
                          "Break at 3:00 PM for 30m"
                        ].map(ex => (
                          <button
                            key={ex}
                            type="button"
                            onClick={() => setAiInput(ex)}
                            className="text-[9.5px] font-semibold bg-[var(--glass)] border border-[var(--border)]/40 hover:border-teal-500/30 rounded-lg px-2.5 py-1 text-foreground-secondary hover:text-foreground transition-all cursor-pointer"
                          >
                            {ex}
                          </button>
                        ))}
                      </div>
                    </div>
                  </form>
                </Card>

                {/* JSON Timetable Import + Sync (beautified, supports multi-day via "days" array) */}
                <Card hoverable={false} className="bg-[var(--surface)] border border-[var(--border)] p-5 rounded-[32px] shadow-xl space-y-4">
                  <div className="border-b border-[var(--border)]/40 pb-2.5 flex items-center justify-between">
                    <h3 className="text-[var(--text)] text-sm font-heading font-bold flex items-center gap-1.5">
                      <Calendar size={15} className="text-violet-400" />
                      <span>Import Timetable (JSON)</span>
                    </h3>
                    {parsedBlocks.length > 0 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-400 font-mono">{parsedBlocks.length} ready</span>
                    )}
                  </div>

                  <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                    Paste a JSON array. Supports <code>day_of_week</code> or <code>"days": [0,1,2,3,4]</code> for multiple days at once.
                  </p>

                  <div className="relative">
                    <textarea
                      value={jsonInput}
                      onChange={e => setJsonInput(e.target.value)}
                      onBlur={parseJsonInput}
                      placeholder={`[\n  {"title": "Deep Work", "days": [0,1,2,3,4], "start_time": "09:00", "end_time": "11:00", "category": "Code"},\n  {"title": "Gym", "day_of_week": 5, "start_time": "18:00", "end_time": "19:00", "category": "Exercise"}\n]`}
                      rows={4}
                      className="w-full text-[10px] font-mono py-2 px-3 bg-[var(--glass)] border border-[var(--border)] rounded-2xl outline-none focus:border-[var(--accent)] transition-all placeholder:text-foreground-muted resize-y pr-20"
                    />
                    <label className="absolute top-2 right-2 text-[9px] px-2.5 py-0.5 rounded-lg bg-[var(--accent)]/90 text-white cursor-pointer font-bold flex items-center gap-1 hover:brightness-110">
                      <input type="file" accept="application/json,.json" onChange={handleJsonFile} className="hidden" />
                      Upload
                    </label>
                  </div>

                  <div className="flex gap-2">
                    <Button onClick={parseJsonInput} variant="glass" className="flex-1 py-1.5 text-xs font-bold" disabled={!jsonInput.trim()}>
                      Parse / Preview
                    </Button>
                    <button
                      onClick={syncTimetableFromJson}
                      disabled={importing || parsedBlocks.length === 0}
                      className="flex-1 py-1.5 rounded-xl text-xs font-bold transition-all disabled:opacity-50 border-none flex items-center justify-center gap-1.5"
                      style={{ backgroundColor: parsedBlocks.length ? '#7c3aed' : undefined, color: '#fff' }}
                    >
                      {importing ? <Loader2 size={12} className="animate-spin" /> : null}
                      {importing ? 'Syncing…' : 'Sync Timetable'}
                    </button>
                  </div>

                  {parsedBlocks.length > 0 && (
                    <div className="pt-1 border-t border-[var(--border)]/30">
                      <div className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] mb-1 font-bold">Preview (will be added on Sync)</div>
                      <div className="max-h-28 overflow-auto text-[10px] space-y-0.5 font-mono bg-[var(--glass)]/60 p-2 rounded-xl border border-[var(--border)]/30">
                        {parsedBlocks.slice(0, 6).map((b, idx) => (
                          <div key={idx} className="flex justify-between">
                            <span className="truncate">{SHORT_DAYS[b.day_of_week]} {b.start_time}–{b.end_time} {b.title}</span>
                            <span className="text-[var(--text-muted)]">{b.category}</span>
                          </div>
                        ))}
                        {parsedBlocks.length > 6 && <div className="text-[var(--text-muted)]">+{parsedBlocks.length-6} more…</div>}
                      </div>
                      <button onClick={() => { setParsedBlocks([]); setJsonInput('') }} className="mt-2 text-[9px] text-rose-400 hover:text-rose-500">Clear import</button>
                    </div>
                  )}
                </Card>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
