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
function MiniCalendar() {
  const [cur, setCur] = useState(new Date())
  const today = new Date()
  const y = cur.getFullYear()
  const m = cur.getMonth()
  const firstDay = new Date(y, m, 1).getDay()
  const daysInMonth = new Date(y, m + 1, 0).getDate()
  const offset = firstDay === 0 ? 6 : firstDay - 1 // Mon start
  const days = Array.from({ length: 42 }, (_, i) => {
    const d = i - offset + 1
    return d >= 1 && d <= daysInMonth ? d : null
  })
  const monthName = cur.toLocaleString('default', { month: 'long', year: 'numeric' })
  const isToday = (d) => d === today.getDate() && m === today.getMonth() && y === today.getFullYear()

  return (
    <div style={{ background: 'var(--card)', borderRadius: 24, padding: '20px', border: '1.5px solid var(--glass-border)', boxShadow: 'var(--glass-shadow)' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text)' }}>{monthName}</span>
        <div style={{ display: 'flex', gap: 4 }}>
          {[ChevronLeft, ChevronRightIcon].map((Icon, i) => (
            <button key={i} onClick={() => setCur(new Date(y, m + (i === 0 ? -1 : 1), 1))} style={{
              width: 28, height: 28, borderRadius: 8, border: '1px solid var(--glass-border)',
              background: 'var(--bg)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)'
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
        {days.map((d, i) => (
          <div key={i} style={{
            textAlign: 'center', fontSize: '0.8rem',
            padding: '7px 0', borderRadius: 10, cursor: d ? 'pointer' : 'default',
            background: isToday(d) ? 'var(--text)' : 'transparent',
            color: isToday(d) ? (document.documentElement.classList.contains('dark') ? '#000' : '#fff') : d ? 'var(--text-secondary)' : 'transparent',
            fontWeight: isToday(d) ? 700 : (d ? 500 : 400),
          }}>{d}</div>
        ))}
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

  // Focus Timer States
  const [focusTime, setFocusTime] = useState(1500) // 25 minutes
  const [focusActive, setFocusActive] = useState(false)
  const [focusGoal, setFocusGoal] = useState(() => localStorage.getItem('basecamp_focus_goal') || '')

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

  // Zen / Ambient Audio Synthesis (White Noise & Rain)
  const [zenSound, setZenSound] = useState(null) // 'rain' | 'white' | null
  const audioCtxRef = useRef(null)
  const sourceNodeRef = useRef(null)
  const filterNodeRef = useRef(null)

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

  const hour = new Date().getHours()
  const greeting = hour < 5 ? 'Still grinding' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : hour < 21 ? 'Good evening' : 'Good night'
  const greetEmoji = hour < 5 ? '🌙' : hour < 12 ? '☀️' : hour < 17 ? '👋' : hour < 21 ? '🌆' : '✨'

  const lcSolved = stats?.leetcode?.done || 0
  const lcTotal = Object.values(stats?.leetcode || {}).reduce((a, b) => a + b, 0)
  const todoDone = stats?.todos?.done || 0
  const todoTotal = Object.values(stats?.todos || {}).reduce((a, b) => a + b, 0)
  const todayKey = new Date().toISOString().split('T')[0]
  const habitsLogged = habitsData.habits.filter(h => (habitsData.logs[h.id] || []).includes(todayKey)).length
  const lcPct = lcTotal > 0 ? Math.round((lcSolved / lcTotal) * 100) : 0

  return (
    <div className="overview-grid">
      {/* ── COLUMN 1 ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Card 1: Title Card */}
        <div style={{
          background: 'var(--card)', border: '1.5px solid var(--glass-border)',
          borderRadius: 24, padding: '24px 28px', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', minHeight: 130, position: 'relative', overflow: 'hidden'
        }}>
          <div>
            <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.14em', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#06b6d4', display: 'inline-block' }} />
              BASE CAMP
            </div>
            <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.02em', margin: 0 }}>
              {user?.username || 'Friend'}
            </h1>
          </div>
          {/* Glowing Crescent Moon */}
          <div style={{ marginRight: 8 }}>
            <svg width="50" height="50" viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 0 12px rgba(245,158,11,0.65))' }}>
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
          <span style={{ fontSize: '1rem', fontWeight: 700, color: '#10b981', letterSpacing: '0.02em' }}>Kanban</span>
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
          <span style={{ fontSize: '1rem', fontWeight: 700, color: '#f97316', letterSpacing: '0.02em' }}>Notes</span>
        </button>
      </div>

      {/* ── COLUMN 2 ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Card 1: Circular Progress Widget */}
        <div style={{
          background: 'var(--card)', border: '1.5px solid var(--glass-border)',
          borderRadius: 24, padding: '20px 24px', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', minHeight: 130
        }}>
          <CircularProgress percentage={todoTotal > 0 ? Math.round((todoDone / todoTotal) * 100) : 90} />
        </div>

        {/* Card 2: Overview Stats Widget */}
        <div 
          onClick={() => setActive('todos')}
          style={{
            background: 'rgba(236, 72, 153, 0.03)', border: '1.5px solid rgba(236, 72, 153, 0.12)',
            borderRadius: 24, padding: '24px 20px', display: 'flex', flexDirection: 'column',
            justifyContent: 'space-between', minHeight: 180, cursor: 'pointer', transition: 'all 0.2s',
            position: 'relative', overflow: 'hidden'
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
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1, color: '#ec4899', paddingBottom: 16 }}>
            <Network size={36} style={{ filter: 'drop-shadow(0 0 10px rgba(236,72,153,0.3))' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 16 }}>
            {[
              { label: 'Tasks', val: todoDone, total: todoTotal, color: '#10b981' },
              { label: 'DSA', val: lcSolved, total: lcTotal, color: '#f59e0b' },
              { label: 'Spaced', val: stats?.notes || 0, total: 15, color: '#8b5cf6' }
            ].map(item => {
              const pct = item.total > 0 ? Math.round((item.val / item.total) * 100) : 50;
              return (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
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
                </div>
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

      {/* ── COLUMN 3 ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, position: 'sticky', top: 96 }}>
        {/* Calendar */}
        <MiniCalendar />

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
