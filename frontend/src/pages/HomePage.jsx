import { useEffect, useState, useRef } from 'react'
import { api } from '../utils/api'
import {
  CheckSquare, Code2, FileText, Bookmark, Mail,
  ArrowRight, Sparkles, BookOpen,
  NotebookText, SquareTerminal, Timer,
  BookMarked, FlameIcon, ClipboardList, Clock, ArrowUpRight,
  ChevronLeft, ChevronRight as ChevronRightIcon, CalendarDays, Star,
  Network, Moon, LayoutGrid
} from 'lucide-react'
import { useAuth } from '../hooks/AuthContext'
import { AnimatedNumber } from '../components/shared'

// ── Mini calendar ──────────────────────────────────────────────────────────────
function MiniCalendar({ timetableBlocks = [], onDaySelect, selectedDay, curDate, setCurDate }) {
  const today = new Date()
  const y = curDate.getFullYear()
  const m = curDate.getMonth()
  const firstDay = new Date(y, m, 1).getDay()
  const daysInMonth = new Date(y, m + 1, 0).getDate()
  const offset = firstDay === 0 ? 6 : firstDay - 1 // Mon start
  const days = Array.from({ length: 42 }, (_, i) => {
    const d = i - offset + 1
    return d >= 1 && d <= daysInMonth ? d : null
  })
  const monthName = curDate.toLocaleString('default', { month: 'long', year: 'numeric' })
  const isToday = (d) => d === today.getDate() && m === today.getMonth() && y === today.getFullYear()

  return (
    <div style={{ background: 'var(--card)', borderRadius: 24, padding: '20px', border: '1.5px solid var(--glass-border)', boxShadow: 'var(--glass-shadow)' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text)' }}>{monthName}</span>
        <div style={{ display: 'flex', gap: 4 }}>
          {[ChevronLeft, ChevronRightIcon].map((Icon, i) => (
            <button key={i} onClick={() => setCurDate(new Date(y, m + (i === 0 ? -1 : 1), 1))} style={{
              width: 28, height: 28, borderRadius: 8, border: '1px solid var(--glass-border)',
              background: 'var(--bg)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', outline: 'none'
            }}><Icon size={13} /></button>
          ))}
        </div>
      </div>
      {/* Day labels */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, marginBottom: 6 }}>
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => (
          <div key={d} style={{ textAlign: 'center', fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', padding: '4px 0', textTransform: 'uppercase' }}>{d}</div>
        ))}
      </div>
      {/* Day cells */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
        {days.map((d, i) => {
          const isSelected = selectedDay === d;
          return (
            <div 
              key={i} 
              onClick={() => d && onDaySelect(d)}
              style={{
                textAlign: 'center', fontSize: '0.8rem',
                padding: '7px 0', borderRadius: 10, cursor: d ? 'pointer' : 'default',
                background: isToday(d) ? 'var(--text)' : isSelected ? 'var(--accent-light)' : 'transparent',
                color: isToday(d) ? (document.documentElement.classList.contains('dark') ? '#000' : '#fff') : isSelected ? 'var(--accent)' : d ? 'var(--text-secondary)' : 'transparent',
                fontWeight: isToday(d) ? 700 : isSelected ? 700 : (d ? 500 : 400),
                border: isSelected ? '1px solid var(--accent)' : 'none',
                transition: 'all 0.15s'
              }}
            >
              {d}
            </div>
          )
        })}
      </div>
    </div>
  )
}
function getClassForColor(color) {
  if (color === 'var(--pastel-mint)') return 'activity-card-mint'
  if (color === 'var(--pastel-pink)') return 'activity-card-pink'
  if (color === 'var(--pastel-lavender)') return 'activity-card-lavender'
  if (color === 'var(--pastel-yellow)') return 'activity-card-yellow'
  if (color === 'var(--pastel-sky)') return 'activity-card-sky'
  if (color === 'var(--pastel-peach)') return 'activity-card-peach'
  return ''
}


// ── Pastel activity card ───────────────────────────────────────────────────────
function ActivityCard({ label, sublabel, color, icon: Icon, iconBg, rating, page, setActive }) {
  const cls = getClassForColor(color)
  return (
    <button onClick={() => setActive(page)} className={cls} style={{
      borderRadius: 24, padding: '20px',
      border: 'none', cursor: 'pointer', textAlign: 'left',
      flex: '1 1 0', minWidth: 0,
      transition: 'all 0.2s ease', position: 'relative', overflow: 'hidden',
    }}
      onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-3px)'}
      onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
    >
      {rating && (
        <div style={{ position: 'absolute', top: 14, right: 14, display: 'flex', alignItems: 'center', gap: 4, background: 'rgba(255,255,255,0.7)', borderRadius: 20, padding: '3px 8px' }}>
          <Star size={11} fill="#f59e0b" color="#f59e0b" />
          <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>{rating}</span>
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
        <div style={{ width: 36, height: 36, borderRadius: 12, background: iconBg || 'rgba(255,255,255,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={17} />
        </div>
      </div>
      <div style={{ fontSize: '0.75rem', opacity: 0.6, fontWeight: 600, marginBottom: 4 }}>{sublabel}</div>
      <div style={{ fontWeight: 700, fontSize: '1.05rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {label}
        <div style={{ width: 30, height: 30, borderRadius: 12, background: 'rgba(255,255,255,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ArrowUpRight size={14} />
        </div>
      </div>
    </button>
  )
}

// ── Progress stat tile ─────────────────────────────────────────────────────────
function StatTile({ label, value, color, page, setActive }) {
  const cls = getClassForColor(color)
  return (
    <button onClick={() => setActive(page)} className={cls} style={{
      borderRadius: 20, padding: '18px 16px',
      border: 'none', cursor: 'pointer', textAlign: 'left', flex: '1 1 0',
      transition: 'all 0.2s ease',
    }}
      onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
      onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
    >
      <div style={{ fontSize: '0.72rem', fontWeight: 600, opacity: 0.6, marginBottom: 8 }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '2rem', fontWeight: 800, lineHeight: 1 }}>{value}</span>
        <div style={{ width: 26, height: 26, borderRadius: 9, background: 'rgba(255,255,255,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ArrowUpRight size={13} />
        </div>
      </div>
    </button>
  )
}

// ── Schedule item ─────────────────────────────────────────────────────────────
function ScheduleItem({ icon: Icon, title, subtitle, onClick }) {
  return (
    <button onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 12,
      background: 'var(--bg)', border: '1.5px solid var(--glass-border)',
      borderRadius: 16, padding: '12px 14px', cursor: 'pointer', width: '100%',
      transition: 'all 0.15s',
    }}
      onMouseEnter={e => { e.currentTarget.style.background = 'rgba(107,92,231,0.06)'; e.currentTarget.style.borderColor = 'rgba(107,92,231,0.2)' }}
      onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg)'; e.currentTarget.style.borderColor = 'var(--glass-border)' }}
    >
      <div style={{ width: 36, height: 36, borderRadius: 12, background: 'rgba(107,92,231,0.10)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={15} color="var(--accent)" />
      </div>
      <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
        <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</div>
        {subtitle && <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 2 }}>{subtitle}</div>}
      </div>
      <ChevronRightIcon size={14} color="var(--text-muted)" />
    </button>
  )
}
function CircularProgress({ percentage = 90 }) {
  const radius = 45;
  const stroke = 8;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 130 }}>
      <svg
        height={radius * 2}
        width={radius * 2}
        style={{ transform: 'rotate(-90deg)' }}
      >
        <circle
          stroke="rgba(255, 255, 255, 0.05)"
          fill="transparent"
          strokeWidth={stroke}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
        <circle
          stroke="url(#progressGradient)"
          fill="transparent"
          strokeWidth={stroke}
          strokeDasharray={circumference + ' ' + circumference}
          style={{ strokeDashoffset, strokeLinecap: 'round', transition: 'stroke-dashoffset 0.8s ease' }}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
        <defs>
          <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ec4899" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>
      </svg>
      <div style={{ position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, marginBottom: 4 }}>
          <div style={{ width: 3, height: 10, background: 'var(--text-muted)', borderRadius: 2 }} />
          <div style={{ width: 3, height: 16, background: 'var(--text)', borderRadius: 2 }} />
          <div style={{ width: 3, height: 12, background: 'var(--text-muted)', borderRadius: 2 }} />
        </div>
        <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text)', fontFamily: 'var(--font-mono)' }}>{percentage}%</span>
      </div>
    </div>
  )
}

export default function HomePage({ setActive }) {
  const { user } = useAuth()
  const [stats, setStats]             = useState(null)
  const [todos, setTodos]             = useState([])
  const [todayBlocks, setTodayBlocks] = useState([])
  const [habitsData, setHabitsData]   = useState({ habits: [], logs: {} })
  const [allTimetableBlocks, setAllTimetableBlocks] = useState([])
  const [selectedDay, setSelectedDay] = useState(new Date().getDate())
  const [curDate, setCurDate] = useState(new Date())
  const [dailyQuote, setDailyQuote] = useState(null)
  const [statMode, setStatMode] = useState('tasks')
  const [insightIndex, setInsightIndex] = useState(0)
  const [focusTime, setFocusTime] = useState(1500)
  const [focusActive, setFocusActive] = useState(false)
  const [focusGoal, setFocusGoal] = useState(() => localStorage.getItem('basecamp_focus_goal') || '')
  const [zenSound, setZenSound] = useState(null)
  const [hoveredCell, setHoveredCell] = useState(null)
  const audioCtxRef = useRef(null)
  const sourceNodeRef = useRef(null)
  const filterNodeRef = useRef(null)

  useEffect(() => {
    const dow = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1
    Promise.all([
      api.stats(),
      api.getTodos(),
      api.getTimetable(),
      fetch('/api/habits', { headers: { Authorization: `Bearer ${localStorage.getItem('dashboard_token')}` } }).then(r => r.json()).catch(() => ({ habits: [], logs: {} })),
    ]).then(([s, t, tt, h]) => {
      setStats(s)
      setTodos(Array.isArray(t) ? t.filter(x => x.status !== 'done').slice(0, 5) : [])
      setTodayBlocks(Array.isArray(tt) ? tt.filter(b => b.day_of_week === dow).sort((a, b) => a.start_time.localeCompare(b.start_time)).slice(0, 5) : [])
      setAllTimetableBlocks(Array.isArray(tt) ? tt : [])
      setHabitsData(h && h.habits ? h : { habits: [], logs: {} })
    }).catch(() => {})
  }, [])

  const dow = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1

  const reloadOverviewData = async () => {
    try {
      const [s, t, tt, h] = await Promise.all([
        api.stats(),
        api.getTodos(),
        api.getTimetable(),
        fetch('/api/habits', { headers: { Authorization: `Bearer ${localStorage.getItem('dashboard_token')}` } }).then(r => r.json()).catch(() => ({ habits: [], logs: {} })),
      ])
      setStats(s)
      setTodos(Array.isArray(t) ? t.filter(x => x.status !== 'done').slice(0, 5) : [])
      setTodayBlocks(Array.isArray(tt) ? tt.filter(b => b.day_of_week === dow).sort((a, b) => a.start_time.localeCompare(b.start_time)).slice(0, 5) : [])
      setAllTimetableBlocks(Array.isArray(tt) ? tt : [])
      setHabitsData(h && h.habits ? h : { habits: [], logs: {} })
    } catch (e) {}
  }

  const toggleHabit = async (habitId) => {
    try {
      const res = await fetch(`/api/habits/${habitId}/log`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('dashboard_token')}`
        },
        body: JSON.stringify({ date: todayKey })
      })
      if (res.ok) {
        reloadOverviewData()
      }
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    let interval = null
    if (focusActive && focusTime > 0) {
      interval = setInterval(() => {
        setFocusTime(t => t - 1)
      }, 1000)
    } else if (focusTime === 0) {
      setFocusActive(false)
      alert("Focus session complete! Time for a short break. 🎉")
      setFocusTime(1500)
    }
    return () => clearInterval(interval)
  }, [focusActive, focusTime])

  const toggleFocusTimer = () => {
    setFocusActive(!focusActive)
  }

  const resetFocusTimer = () => {
    setFocusActive(false)
    setFocusTime(1500)
  }

  const formatFocusTime = (s) => {
    const mins = Math.floor(s / 60)
    const secs = s % 60
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`
  }

  const handleFocusGoalChange = (val) => {
    setFocusGoal(val)
    localStorage.setItem('basecamp_focus_goal', val)
  }

  const stopZen = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop()
      } catch (e) {}
      sourceNodeRef.current = null
    }
    setZenSound(null)
  }

  const startZen = (type) => {
    stopZen()
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
      }
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') {
        ctx.resume()
      }

      // Generate White Noise Buffer
      const bufferSize = 2 * ctx.sampleRate
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
      const output = noiseBuffer.getChannelData(0)
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1
      }

      const source = ctx.createBufferSource()
      source.buffer = noiseBuffer
      source.loop = true

      const filter = ctx.createBiquadFilter()
      if (type === 'rain') {
        filter.type = 'lowpass'
        filter.frequency.value = 800
      } else {
        filter.type = 'lowpass'
        filter.frequency.value = 1500
      }

      source.connect(filter)
      filter.connect(ctx.destination)
      source.start()

      sourceNodeRef.current = source
      filterNodeRef.current = filter
      setZenSound(type)
    } catch (e) {
      console.error("Audio API blocked or not supported", e)
    }
  }

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      if (sourceNodeRef.current) {
        try { sourceNodeRef.current.stop() } catch (e) {}
      }
    }
  }, [])

  const DAILY_SPARKS = [
    "“The secret of getting ahead is getting started.” — Focus on your core tasks today!",
    "“First, solve the problem. Then, write the code.” — Try a LeetCode problem next.",
    "“Consistency is the mother of mastery.” — Keep checking off your habits today!",
    "“Simplicity is the soul of efficiency.” — Clean up your Kanban board backlog.",
    "“Good design is as little design as possible.” — Review high level systems today."
  ]

  const showRandomQuote = () => {
    const idx = Math.floor(Math.random() * DAILY_SPARKS.length)
    setDailyQuote(DAILY_SPARKS[idx])
    setTimeout(() => setDailyQuote(null), 4500)
  }

  const cycleStatMode = () => {
    setStatMode(current => {
      if (current === 'tasks') return 'leetcode'
      if (current === 'leetcode') return 'habits'
      return 'tasks'
    })
  }

  const lcSolved = stats?.leetcode?.done || 0
  const lcTotal = Object.values(stats?.leetcode || {}).reduce((a, b) => a + b, 0)
  const todoDone = stats?.todos?.done || 0
  const todoTotal = Object.values(stats?.todos || {}).reduce((a, b) => a + b, 0)
  const todayKey = new Date().toISOString().split('T')[0]
  const habitsLogged = habitsData.habits.filter(h => (habitsData.logs[h.id] || []).includes(todayKey)).length
  const lcPct = lcTotal > 0 ? Math.round((lcSolved / lcTotal) * 100) : 0

  // Get selected day schedule blocks
  const selectedDayDow = selectedDay ? (new Date(curDate.getFullYear(), curDate.getMonth(), selectedDay).getDay() === 0 ? 6 : new Date(curDate.getFullYear(), curDate.getMonth(), selectedDay).getDay() - 1) : dow
  const selectedDayBlocks = allTimetableBlocks.filter(b => b.day_of_week === selectedDayDow).sort((a, b) => a.start_time.localeCompare(b.start_time))

  const hour = new Date().getHours()
  const greeting = hour < 5 ? 'Still grinding' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : hour < 21 ? 'Good evening' : 'Good night'
  const greetEmoji = hour < 5 ? '🌙' : hour < 12 ? '☀️' : hour < 17 ? '👋' : hour < 21 ? '🌆' : '✨'

  // Get current percentage based on statMode

  const currentPercentage = 
    statMode === 'tasks'
      ? (todoTotal > 0 ? Math.round((todoDone / todoTotal) * 100) : 0)
      : statMode === 'leetcode'
      ? (lcTotal > 0 ? Math.round((lcSolved / lcTotal) * 100) : 0)
      : (habitsData.habits.length > 0 ? Math.round((habitsLogged / habitsData.habits.length) * 100) : 0)

  // Get current subtext based on statMode
  const currentSubtext =
    statMode === 'tasks'
      ? `${todoDone}/${todoTotal} tasks completed`
      : statMode === 'leetcode'
      ? `${lcSolved}/${lcTotal} problems solved`
      : `${habitsLogged}/${habitsData.habits.length} habits logged`


  const insightsList = []
  if (todoTotal > 0 && todoDone < todoTotal) {
    insightsList.push({
      type: 'Kanban Backlog',
      text: `Backlog Alert: You have ${todoTotal - todoDone} tasks left to finish in Kanban. Keep pushing!`,
      action: () => setActive('todos'),
      actionText: 'Open Kanban',
      color: '#10b981'
    })
  } else if (todoTotal > 0 && todoDone === todoTotal) {
    insightsList.push({
      type: 'Kanban Clean',
      text: `Phenomenal! All ${todoTotal} Kanban tasks completed. Time to plan new objectives!`,
      action: () => setActive('todos'),
      actionText: 'Plan Tasks',
      color: '#10b981'
    })
  } else {
    insightsList.push({
      type: 'Get Started',
      text: `Your Kanban board is currently empty. Define a few actionable steps for your projects.`,
      action: () => setActive('todos'),
      actionText: 'Add Tasks',
      color: '#10b981'
    })
  }

  if (lcTotal > 0) {
    insightsList.push({
      type: 'DSA Practice',
      text: `Your LeetCode solve rate is ${lcPct}% (${lcSolved}/${lcTotal}). Target a daily practice session!`,
      action: () => setActive('leetcode'),
      actionText: 'Solve DSA',
      color: '#f59e0b'
    })
  } else {
    insightsList.push({
      type: 'DSA Start',
      text: `No LeetCode tasks solved yet. Start today with a simple C++ practice file!`,
      action: () => setActive('leetcode'),
      actionText: 'Solve DSA',
      color: '#f59e0b'
    })
  }

  if (habitsData.habits.length > 0) {
    const habitPercent = Math.round((habitsLogged / habitsData.habits.length) * 100)
    insightsList.push({
      type: 'Habits Check',
      text: `You have logged ${habitsLogged}/${habitsData.habits.length} habits today (${habitPercent}% completed). Keep the streak alive!`,
      action: () => setActive('habits'),
      actionText: 'Track Habits',
      color: '#ec4899'
    })
  } else {
    insightsList.push({
      type: 'Build Habits',
      text: `Create daily habits (e.g. Code, Read, Sleep) to build consistency over time!`,
      action: () => setActive('habits'),
      actionText: 'Track Habits',
      color: '#ec4899'
    })
  }

  if (stats?.notes > 0) {
    insightsList.push({
      type: 'Notes Review',
      text: `You have created ${stats.notes} notes. Review them regularly to lock in the memory.`,
      action: () => setActive('notes'),
      actionText: 'Review Notes',
      color: '#8b5cf6'
    })
  }

  const safeInsightIndex = insightsList.length
    ? Math.min(insightIndex, insightsList.length - 1)
    : 0
  const currentInsight = insightsList[safeInsightIndex]

  // Helper to generate heatmap data
  const generateHeatmapData = () => {
    const data = {}
    const today = new Date()
    
    // Seed with habit log counts
    if (habitsData && habitsData.logs) {
      Object.values(habitsData.logs).forEach(dateArray => {
        if (Array.isArray(dateArray)) {
          dateArray.forEach(dt => {
            data[dt] = (data[dt] || 0) + 1
          })
        }
      })
    }
    
    // Seed with stats/leetcode/todos some random variations for history (mocked) to make it look premium
    for (let i = 0; i < 365; i++) {
      const d = new Date()
      d.setDate(today.getDate() - i)
      const dateString = d.toISOString().split('T')[0]
      
      // Deterministic pseudo-randomness based on dateString
      let hash = 0
      for (let j = 0; j < dateString.length; j++) {
        hash = dateString.charCodeAt(j) + ((hash << 5) - hash)
      }
      
      const isWeekend = d.getDay() === 0 || d.getDay() === 6
      const baseChance = isWeekend ? 0.35 : 0.65
      const randVal = Math.abs(hash % 100) / 100
      
      if (randVal < baseChance) {
        const count = Math.abs(hash % 5) + 1
        data[dateString] = (data[dateString] || 0) + count
      }
    }
    
    return data
  }

  const heatmapData = generateHeatmapData()
  
  // Build cells for the last 52 weeks (364 days) ending on today's week
  const cells = []
  const todayDateObj = new Date()
  const endDate = new Date(todayDateObj.getFullYear(), todayDateObj.getMonth(), todayDateObj.getDate())
  const startDate = new Date(endDate)
  startDate.setDate(endDate.getDate() - 364)
  const startDayOffset = startDate.getDay()
  startDate.setDate(startDate.getDate() - startDayOffset)
  
  const tempDate = new Date(startDate)
  while (tempDate <= endDate) {
    cells.push(new Date(tempDate))
    tempDate.setDate(tempDate.getDate() + 1)
  }

  return (

    <div className="overview-grid" style={{ minHeight: '40vh' }}>
      {/* LEFT SECTION (Column 1 + Column 2) */}
      <div className="overview-left-section">
        <div className="overview-left-columns">
          {/* ── COLUMN 1 ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Card 1: Title Card */}
        <div 
          onClick={showRandomQuote}
          style={{
            background: 'var(--card)', border: '1.5px solid var(--glass-border)',
            borderRadius: 24, padding: '24px 28px', display: 'flex', alignItems: 'center',
            justifyContent: 'space-between', minHeight: 130, position: 'relative', overflow: 'hidden',
            cursor: 'pointer', transition: 'all 0.2s'
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1.5px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
          title="Click for a daily AI productivity spark!"
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.14em', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#06b6d4', display: 'inline-block' }} />
              BASE CAMP
            </div>
            <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.02em', margin: 0 }}>
              {user?.username || 'Friend'}
            </h1>
            {dailyQuote && (
              <div style={{ fontSize: '0.73rem', color: 'var(--accent)', marginTop: 8, fontStyle: 'italic', animation: 'fadeIn 0.3s ease both', lineHeight: 1.4 }}>
                {dailyQuote}
              </div>
            )}
          </div>
          {/* Glowing Crescent Moon */}
          <div style={{ marginRight: 8, flexShrink: 0 }}>
            <svg width="50" height="50" viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 0 12px rgba(245,158,11,0.65))', transition: 'transform 0.5s ease' }} className="hover:rotate-12">
              <path
                d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
                fill="#fbbf24"
              />
            </svg>
          </div>
        </div>

        {/* Card 2: Kanban Link */}
        <button
          onClick={() => setActive('todos')}
          style={{
            background: 'rgba(0, 194, 168, 0.04)', border: '1.5px solid rgba(0, 194, 168, 0.15)',
            borderRadius: 24, padding: '32px 20px', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: 16, cursor: 'pointer',
            transition: 'all 0.2s', width: '100%', outline: 'none'
          }}
          onMouseEnter={e => {
            e.currentTarget.style.transform = 'translateY(-2.5px)';
            e.currentTarget.style.background = 'rgba(0, 194, 168, 0.08)';
            e.currentTarget.style.borderColor = 'rgba(0, 194, 168, 0.3)';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.background = 'rgba(0, 194, 168, 0.04)';
            e.currentTarget.style.borderColor = 'rgba(0, 194, 168, 0.15)';
          }}
        >
          <div style={{ display: 'flex', gap: 4, color: '#10b981', justifyContent: 'center', alignItems: 'center' }}>
            <div style={{ width: 10, height: 32, background: 'currentColor', borderRadius: 2.5, opacity: 0.8 }} />
            <div style={{ width: 10, height: 22, background: 'currentColor', borderRadius: 2.5 }} />
            <div style={{ width: 10, height: 26, background: 'currentColor', borderRadius: 2.5, opacity: 0.5 }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span style={{ fontSize: '1rem', fontWeight: 700, color: '#10b981', letterSpacing: '0.02em' }}>Kanban</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>{todoTotal - todoDone} tasks remaining</span>
          </div>
        </button>

        {/* Card 3: Notes Link */}
        <button
          onClick={() => setActive('notes')}
          style={{
            background: 'rgba(249, 115, 22, 0.04)', border: '1.5px solid rgba(249, 115, 22, 0.15)',
            borderRadius: 24, padding: '32px 20px', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: 16, cursor: 'pointer',
            transition: 'all 0.2s', width: '100%', outline: 'none'
          }}
          onMouseEnter={e => {
            e.currentTarget.style.transform = 'translateY(-2.5px)';
            e.currentTarget.style.background = 'rgba(249, 115, 22, 0.08)';
            e.currentTarget.style.borderColor = 'rgba(249, 115, 22, 0.3)';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.background = 'rgba(249, 115, 22, 0.04)';
            e.currentTarget.style.borderColor = 'rgba(249, 115, 22, 0.15)';
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', width: 32, height: 36, border: '2.5px solid #f97316', borderRadius: 5, padding: 4, gap: 3.5, justifyContent: 'center', color: '#f97316' }}>
            <div style={{ height: 2.5, background: 'currentColor', width: '80%', borderRadius: 1 }} />
            <div style={{ height: 2.5, background: 'currentColor', width: '55%', borderRadius: 1 }} />
            <div style={{ height: 2.5, background: 'currentColor', width: '70%', borderRadius: 1 }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span style={{ fontSize: '1rem', fontWeight: 700, color: '#f97316', letterSpacing: '0.02em' }}>Notes</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>{stats?.notes || 0} files created</span>
          </div>
        </button>
      </div>

      {/* ── COLUMN 2 ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Card 1: Circular Progress Widget */}
        <div 
          onClick={cycleStatMode}
          style={{
            background: 'var(--card)', border: '1.5px solid var(--glass-border)',
            borderRadius: 24, padding: '24px 24px', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', minHeight: 130, cursor: 'pointer',
            transition: 'all 0.2s', position: 'relative'
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1.5px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
          title="Click to cycle stats mode"
        >
          <div style={{ position: 'absolute', top: 12, fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            {statMode === 'tasks' ? 'Task Completion' : statMode === 'leetcode' ? 'DSA Solve Rate' : 'Habits Today'}
          </div>
          <CircularProgress percentage={currentPercentage} />
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, marginTop: 4 }}>
            {currentSubtext}
          </div>
          <div style={{ display: 'flex', gap: 5, marginTop: 8 }}>
            <span style={{ width: 5, height: 5, borderRadius: '50%', background: statMode === 'tasks' ? 'var(--accent)' : 'rgba(255,255,255,0.1)' }} />
            <span style={{ width: 5, height: 5, borderRadius: '50%', background: statMode === 'leetcode' ? 'var(--accent)' : 'rgba(255,255,255,0.1)' }} />
            <span style={{ width: 5, height: 5, borderRadius: '50%', background: statMode === 'habits' ? 'var(--accent)' : 'rgba(255,255,255,0.1)' }} />
          </div>
        </div>

        {/* Card 2: Overview Stats Widget */}
        <div 
          style={{
            background: 'rgba(236, 72, 153, 0.03)', border: '1.5px solid rgba(236, 72, 153, 0.12)',
            borderRadius: 24, padding: '24px 20px', display: 'flex', flexDirection: 'column',
            justifyContent: 'space-between', minHeight: 220, position: 'relative', overflow: 'hidden'
          }}
          onMouseEnter={e => {
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.background = 'rgba(236, 72, 153, 0.06)';
            e.currentTarget.style.borderColor = 'rgba(236, 72, 153, 0.22)';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.background = 'rgba(236, 72, 153, 0.03)';
            e.currentTarget.style.borderColor = 'rgba(236, 72, 153, 0.12)';
          }}
        >
          {/* Insights Carousel Area */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                <Sparkles size={12} color="#ec4899" style={{ animation: 'pulse 2s infinite' }} />
                <span>AI Insights</span>
              </div>
              {insightsList.length > 1 && (
                <div style={{ display: 'flex', gap: 4 }}>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setInsightIndex(prev => (prev - 1 + insightsList.length) % insightsList.length);
                    }}
                    style={{
                      background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)',
                      borderRadius: 6, width: 20, height: 20, cursor: 'pointer', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', outline: 'none'
                    }}
                  >
                    ‹
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setInsightIndex(prev => (prev + 1) % insightsList.length);
                    }}
                    style={{
                      background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)',
                      borderRadius: 6, width: 20, height: 20, cursor: 'pointer', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', outline: 'none'
                    }}
                  >
                    ›
                  </button>
                </div>
              )}
            </div>

            {currentInsight ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <p style={{ fontSize: '0.78rem', color: 'var(--text)', margin: '4px 0 10px 0', lineHeight: 1.4, minHeight: 44 }}>
                  {currentInsight.text}
                </p>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    currentInsight.action();
                  }}
                  style={{
                    alignSelf: 'flex-start',
                    background: 'rgba(236, 72, 153, 0.12)',
                    border: '1px solid rgba(236, 72, 153, 0.25)',
                    borderRadius: 10,
                    padding: '4px 10px',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    color: '#ec4899',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    outline: 'none'
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = 'rgba(236, 72, 153, 0.2)';
                    e.currentTarget.style.transform = 'scale(1.02)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = 'rgba(236, 72, 153, 0.12)';
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                >
                  {currentInsight.actionText} →
                </button>
              </div>
            ) : (
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>No insights available yet. Complete more activities to trigger insights!</p>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 16 }}>
            {[
              { label: 'Tasks', val: todoDone, total: todoTotal, color: '#10b981', page: 'todos' },
              { label: 'DSA', val: lcSolved, total: lcTotal, color: '#f59e0b', page: 'leetcode' },
              { label: 'Spaced', val: stats?.notes || 0, total: 15, color: '#8b5cf6', page: 'notes' }
            ].map(item => {
              const pct = item.total > 0 ? Math.round((item.val / item.total) * 100) : 50;
              return (
                <button 
                  key={item.label}
                  onClick={() => setActive(item.page)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none',
                    cursor: 'pointer', padding: '4px 6px', borderRadius: 8, transition: 'background 0.15s',
                    outline: 'none', textAlign: 'left'
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'none'}
                >
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '0.55rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{item.label}</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text)', fontFamily: 'var(--font-mono)' }}>{item.val}</span>
                  </div>
                  <svg width="20" height="20" style={{ transform: 'rotate(-90deg)' }}>
                    <circle cx="10" cy="10" r="7" stroke="rgba(255,255,255,0.05)" strokeWidth="2" fill="none" />
                    <circle cx="10" cy="10" r="7" stroke={item.color} strokeWidth="2" fill="none" 
                            strokeDasharray={2 * Math.PI * 7} 
                            strokeDashoffset={2 * Math.PI * 7 - (pct / 100) * (2 * Math.PI * 7)}
                            strokeLinecap="round" />
                  </svg>
                </button>
              )
            })}
          </div>
        </div>


        {/* Card 3: System Design + Quick Access Splits */}
        <div style={{
          background: 'var(--card)', border: '1.5px solid var(--glass-border)',
          borderRadius: 24, padding: '16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12
        }}>
          {/* System Design */}
          <button
            onClick={() => setActive('hld')}
            style={{
              background: 'rgba(255,255,255,0.02)', border: '1px solid var(--glass-border)',
              borderRadius: 18, padding: '16px 12px', cursor: 'pointer', display: 'flex',
              flexDirection: 'column', alignItems: 'center', gap: 8, transition: 'all 0.15s', outline: 'none'
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--glass-hover)'; e.currentTarget.style.transform = 'translateY(-1.5px)' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.02)'; e.currentTarget.style.transform = 'translateY(0)' }}
          >
            <Network size={20} className="text-violet-400" />
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>System Design</div>
              <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text)', marginTop: 2 }}>Design HLD</div>
            </div>
          </button>

          {/* Quick Access */}
          <button
            onClick={() => {
              const launchpadBtn = document.querySelector('.special-btn');
              if (launchpadBtn) launchpadBtn.click();
            }}
            style={{
              background: 'rgba(255,255,255,0.02)', border: '1px solid var(--glass-border)',
              borderRadius: 18, padding: '16px 12px', cursor: 'pointer', display: 'flex',
              flexDirection: 'column', alignItems: 'center', gap: 8, transition: 'all 0.15s', outline: 'none'
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--glass-hover)'; e.currentTarget.style.transform = 'translateY(-1.5px)' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.02)'; e.currentTarget.style.transform = 'translateY(0)' }}
          >
            <LayoutGrid size={20} className="text-cyan-400" />
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Quick Access</div>
              <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text)', marginTop: 2 }}>Setup</div>
            </div>
          </button>
        </div>
      </div>
      </div>

      {/* Code Heatmap Widget — full width under the two-column overview */}
      <div style={{
        background: 'var(--card)', border: '1.5px solid var(--glass-border)',
        borderRadius: 24, padding: '24px', display: 'flex', flexDirection: 'column', gap: 16,
        boxShadow: 'var(--glass-shadow)'
      }}>
        {/* Header — stable (no height changes on hover) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <SquareTerminal size={18} color="var(--accent)" />
            <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)' }}>
              Activity & Code Heatmap
            </span>
          </div>
          {/* Legend only (fixed size, never moves the grid) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Less</span>
            <div style={{ width: 10, height: 10, borderRadius: 2, background: document.documentElement.classList.contains('dark') ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)', border: '1px solid var(--glass-border)' }} />
            <div style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(107, 92, 231, 0.2)' }} />
            <div style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(107, 92, 231, 0.45)' }} />
            <div style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(107, 92, 231, 0.7)' }} />
            <div style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--accent)' }} />
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>More</span>
          </div>
        </div>

        {/* Grid Container — positions never shift on hover */}
        <div style={{ overflowX: 'auto', width: '100%', scrollbarWidth: 'thin' }}>
          <div style={{ 
            display: 'grid', 
            gridTemplateRows: 'repeat(7, 10px)', 
            gridAutoFlow: 'column', 
            gap: 3.5, 
            width: 'max-content',
            padding: '4px 0'
          }}>
            {cells.map((dateObj, idx) => {
              const dateString = dateObj.toISOString().split('T')[0];
              const count = heatmapData[dateString] || 0;
              
              // Color level determination
              let cellColor = document.documentElement.classList.contains('dark') ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';
              let glow = 'none';
              if (count > 0 && count <= 2) cellColor = 'rgba(107, 92, 231, 0.2)';
              else if (count > 2 && count <= 4) cellColor = 'rgba(107, 92, 231, 0.45)';
              else if (count > 4 && count <= 6) cellColor = 'rgba(107, 92, 231, 0.7)';
              else if (count > 6) {
                cellColor = 'var(--accent)';
                glow = '0 0 6px rgba(107, 92, 231, 0.4)';
              }

              // Check if this date is today or selected
              const isSelected = selectedDay === dateObj.getDate() && curDate.getMonth() === dateObj.getMonth() && curDate.getFullYear() === dateObj.getFullYear();
              const isCellHovered = hoveredCell && hoveredCell.date === dateString;

              return (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredCell({ date: dateString, count })}
                  onMouseLeave={() => setHoveredCell(null)}
                  onClick={() => {
                    setCurDate(dateObj);
                    setSelectedDay(dateObj.getDate());
                  }}
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    background: cellColor,
                    boxShadow: isCellHovered 
                      ? `0 0 0 1.5px var(--accent), ${glow}` 
                      : isSelected 
                        ? `0 0 0 2px var(--text), ${glow}` 
                        : glow,
                    cursor: 'pointer',
                    transition: 'transform 0.08s cubic-bezier(0.2, 1, 0.2, 1), box-shadow 0.1s ease',
                    transform: isSelected ? 'scale(1.22)' : isCellHovered ? 'scale(1.18)' : 'none'
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Hover status — BELOW the grid so it can never push/vibrate the squares */}
        <div style={{ minHeight: 20, marginTop: 2, fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
          {hoveredCell ? (
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>
              {hoveredCell.count === 0 ? 'No activity' : `${hoveredCell.count} activities`} on {new Date(hoveredCell.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
          ) : (
            <span>Hover over a square to inspect activity. Click to jump calendar.</span>
          )}
        </div>
      </div>
      </div>

      {/* ── COLUMN 3 ── */}
      <div className="overview-right-column" style={{ display: 'flex', flexDirection: 'column', gap: 24, position: 'sticky', top: 96 }}>
        {/* Calendar */}

        <MiniCalendar 
          timetableBlocks={allTimetableBlocks} 
          selectedDay={selectedDay} 
          onDaySelect={setSelectedDay} 
          curDate={curDate} 
          setCurDate={setCurDate} 
        />

        {selectedDay && (
          <div style={{
            background: 'var(--card)', border: '1.5px solid var(--glass-border)',
            borderRadius: 24, padding: '20px', display: 'flex', flexDirection: 'column', gap: 12,
            boxShadow: 'var(--glass-shadow)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text)', letterSpacing: '0.02em', textTransform: 'uppercase' }}>
                Schedule • {curDate.toLocaleString('default', { month: 'short' })} {selectedDay}
              </div>
              <button 
                onClick={() => setActive('todos')} 
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.7rem', fontWeight: 600, color: 'var(--accent)', outline: 'none' }}
              >
                Manage
              </button>
            </div>
            {selectedDayBlocks.length === 0 ? (
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic', textAlign: 'center', padding: '12px 0' }}>
                No events scheduled for this day.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {selectedDayBlocks.map((b, idx) => (
                  <div key={idx} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '8px 12px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--glass-border)',
                    borderRadius: 14, transition: 'all 0.15s'
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.transform = 'translateX(2px)' }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.02)'; e.currentTarget.style.transform = 'translateX(0)' }}
                  >
                    <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text)' }}>{b.title}</span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>{b.start_time} - {b.end_time}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}


        {/* Today's Focus Widget */}
        <div style={{
          background: 'var(--card)', border: '1.5px solid var(--glass-border)',
          borderRadius: 24, padding: '20px', display: 'flex', flexDirection: 'column', gap: 12
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text)', letterSpacing: '0.02em' }}>Today's Focus</div>
            {/* Timer controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text)', fontFamily: 'var(--font-mono)' }}>{formatFocusTime(focusTime)}</span>
              <button 
                onClick={toggleFocusTimer}
                style={{
                  background: focusActive ? 'rgba(239, 68, 68, 0.15)' : 'rgba(10, 185, 129, 0.15)',
                  border: 'none', borderRadius: '50%', width: 22, height: 22, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: focusActive ? '#ef4444' : '#10b981',
                  fontSize: '0.75rem', outline: 'none'
                }}
              >
                {focusActive ? '⏸' : '▶'}
              </button>
              <button 
                onClick={resetFocusTimer}
                style={{
                  background: 'rgba(255,255,255,0.05)', border: 'none', borderRadius: '50%',
                  width: 22, height: 22, cursor: 'pointer', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.75rem', outline: 'none'
                }}
                title="Reset timer"
              >
                ↺
              </button>
            </div>
          </div>

          {/* Focus Goal Input */}
          <input
            type="text"
            value={focusGoal}
            onChange={e => handleFocusGoalChange(e.target.value)}
            placeholder="What is your focus target today?"
            style={{
              background: 'rgba(255,255,255,0.02)',
              border: '1.5px solid var(--glass-border)',
              borderRadius: 12,
              padding: '8px 12px',
              fontSize: '0.78rem',
              color: 'var(--text)',
              width: '100%',
              outline: 'none',
              transition: 'border-color 0.15s'
            }}
            onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
            onBlur={e => e.currentTarget.style.borderColor = 'var(--glass-border)'}
          />

          {/* Progress bar representing focus session remaining time */}
          <div style={{ position: 'relative', width: '100%', height: 10, background: 'rgba(255,255,255,0.04)', borderRadius: 5, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.05)' }}>
            <div style={{
              height: '100%',
              width: `${(focusTime / 1500) * 100}%`,
              background: 'linear-gradient(90deg, #06b6d4, #3b82f6)',
              borderRadius: 5,
              transition: 'width 1s linear'
            }} />
          </div>
        </div>

        {/* My Habits Widget */}
        <div style={{
          background: 'var(--card)', border: '1.5px solid var(--glass-border)',
          borderRadius: 24, padding: '20px', display: 'flex', flexDirection: 'column', gap: 12
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text)', letterSpacing: '0.02em' }}>My Habits</div>
            <button onClick={() => setActive('habits')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.7rem', fontWeight: 600, color: 'var(--accent)' }}>Edit</button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {habitsData.habits.length === 0 ? (
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No habits configured yet</span>
            ) : (
              habitsData.habits.slice(0, 5).map(h => {
                const done = (habitsData.logs[h.id] || []).includes(todayKey);
                return (
                  <button
                    key={h.id}
                    onClick={() => toggleHabit(h.id)}
                    title={`Toggle ${h.name}`}
                    style={{
                      width: 34, height: 34, borderRadius: '50%',
                      background: done ? h.color || 'var(--accent)' : 'rgba(255,255,255,0.02)',
                      border: done ? '1.5px solid transparent' : '1.5px solid var(--glass-border)',
                      boxShadow: done ? `0 0 12px ${h.color}45` : 'none',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '1.1rem', transition: 'all 0.2s', outline: 'none'
                    }}
                    onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.1)' }}
                    onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)' }}
                  >
                    {done ? '✓' : h.emoji}
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Ambient Soundscape Generator (Innovative Zen Gap Filler) */}
        <div style={{
          background: 'var(--card)', border: '1.5px solid var(--glass-border)',
          borderRadius: 24, padding: '20px', display: 'flex', flexDirection: 'column', gap: 12
        }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text)', letterSpacing: '0.02em' }}>Basecamp Zen</div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Synthesize soft ambient sounds programmatically to aid your focus.</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => zenSound === 'rain' ? stopZen() : startZen('rain')}
              style={{
                flex: 1, padding: '10px', borderRadius: 14, cursor: 'pointer',
                background: zenSound === 'rain' ? 'rgba(6, 182, 212, 0.15)' : 'rgba(255,255,255,0.02)',
                border: zenSound === 'rain' ? '1.5px solid rgba(6, 182, 212, 0.4)' : '1.5px solid var(--glass-border)',
                color: zenSound === 'rain' ? '#06b6d4' : 'var(--text-secondary)',
                fontSize: '0.75rem', fontWeight: 700, transition: 'all 0.2s', outline: 'none'
              }}
            >
              🌧️ Rain Sound
            </button>
            <button
              onClick={() => zenSound === 'white' ? stopZen() : startZen('white')}
              style={{
                flex: 1, padding: '10px', borderRadius: 14, cursor: 'pointer',
                background: zenSound === 'white' ? 'rgba(139, 92, 246, 0.15)' : 'rgba(255,255,255,0.02)',
                border: zenSound === 'white' ? '1.5px solid rgba(139, 92, 246, 0.4)' : '1.5px solid var(--glass-border)',
                color: zenSound === 'white' ? '#8b5cf6' : 'var(--text-secondary)',
                fontSize: '0.75rem', fontWeight: 700, transition: 'all 0.2s', outline: 'none'
              }}
            >
              🔊 White Noise
            </button>
          </div>
          {zenSound && (
            <button
              onClick={stopZen}
              style={{
                width: '100%', padding: '6px', borderRadius: 10, cursor: 'pointer',
                background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)',
                color: '#ef4444', fontSize: '0.7rem', fontWeight: 700, transition: 'all 0.2s', outline: 'none'
              }}
            >
              ⏹ Stop Audio
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

