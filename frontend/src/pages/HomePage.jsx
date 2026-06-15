import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import {
  CheckSquare, Code2, FileText, Bookmark, Mail,
  ArrowRight, Sparkles, BookOpen,
  NotebookText, SquareTerminal, Timer,
  BookMarked, FlameIcon, ClipboardList, Clock, ArrowUpRight,
  ChevronLeft, ChevronRight as ChevronRightIcon, CalendarDays, Star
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
            textAlign: 'center', fontSize: '0.8rem', fontWeight: d ? 500 : 400,
            padding: '7px 0', borderRadius: 10, cursor: d ? 'pointer' : 'default',
            background: isToday(d) ? 'var(--text)' : 'transparent',
            color: isToday(d) ? (document.documentElement.classList.contains('dark') ? '#000' : '#fff') : d ? 'var(--text-secondary)' : 'transparent',
            fontWeight: isToday(d) ? 700 : 500,
          }}>{d}</div>
        ))}
      </div>
    </div>
  )
}

// ── Pastel activity card ───────────────────────────────────────────────────────
function ActivityCard({ label, sublabel, color, icon: Icon, iconBg, rating, page, setActive }) {
  return (
    <button onClick={() => setActive(page)} style={{
      background: color, borderRadius: 24, padding: '20px',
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
          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--pastel-text, #111)' }}>{rating}</span>
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
        <div style={{ width: 36, height: 36, borderRadius: 12, background: iconBg || 'rgba(255,255,255,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={17} color="var(--pastel-text, #333)" />
        </div>
      </div>
      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted, rgba(0,0,0,0.45))', fontWeight: 600, marginBottom: 4 }}>{sublabel}</div>
      <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--pastel-text, #111)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {label}
        <div style={{ width: 30, height: 30, borderRadius: 12, background: 'rgba(255,255,255,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ArrowUpRight size={14} color="var(--pastel-text, #333)" />
        </div>
      </div>
    </button>
  )
}

// ── Progress stat tile ─────────────────────────────────────────────────────────
function StatTile({ label, value, color, page, setActive }) {
  return (
    <button onClick={() => setActive(page)} style={{
      background: color, borderRadius: 20, padding: '18px 16px',
      border: 'none', cursor: 'pointer', textAlign: 'left', flex: '1 1 0',
      transition: 'all 0.2s ease',
    }}
      onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
      onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
    >
      <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted, rgba(0,0,0,0.5))', marginBottom: 8 }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--pastel-text, #111)', lineHeight: 1 }}>{value}</span>
        <div style={{ width: 26, height: 26, borderRadius: 9, background: 'rgba(255,255,255,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ArrowUpRight size={13} color="var(--pastel-text, #333)" />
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

  const priorityColor = { high: '#ef4444', medium: '#f59e0b', low: '#10b981' }

  const QUICK_LINKS = [
    { label: 'LeetCode',       icon: Code2,         page: 'leetcode',   color: '#f59e0b' },
    { label: 'System Design',  icon: BookOpen,       page: 'hld',        color: '#8b5cf6' },
    { label: 'Kanban',         icon: CheckSquare,    page: 'todos',      color: '#10b981' },
    { label: 'Notes',          icon: FileText,       page: 'notes',      color: '#3b82f6' },
    { label: 'Emails',         icon: Mail,           page: 'gmail',      color: '#ec4899' },
    { label: 'Notion',         icon: NotebookText,   page: 'notion',     color: '#64748b' },
    { label: 'Code Editor',    icon: SquareTerminal, page: 'editor',     color: '#06b6d4' },
    { label: 'Bookmarks',      icon: Bookmark,       page: 'bookmarks',  color: '#f97316' },
    { label: 'Pomodoro',       icon: Timer,          page: 'pomodoro',   color: '#ef4444' },
    { label: 'Habits',         icon: FlameIcon,      page: 'habits',     color: '#f59e0b' },
    { label: 'Prep Checklist', icon: ClipboardList,  page: 'prep',       color: '#10b981' },
    { label: 'Flashcards',     icon: BookMarked,     page: 'flashcards', color: '#8b5cf6' },
  ]

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 24, alignItems: 'start', paddingBottom: 32 }}>

      {/* ── LEFT COLUMN ───────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

        {/* Welcome header */}
        <div style={{ background: 'var(--card)', borderRadius: 28, padding: '32px 36px', border: '1.5px solid var(--glass-border)', boxShadow: 'var(--glass-shadow-lg)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: 0, right: 0, width: 200, height: 200, borderRadius: '50%', background: 'radial-gradient(circle, rgba(107,92,231,0.08), transparent)', transform: 'translate(40%, -40%)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', bottom: 0, left: '30%', width: 180, height: 180, borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,194,168,0.06), transparent)', transform: 'translateY(40%)', pointerEvents: 'none' }} />
          <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.14em', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
            Base Camp
          </div>
          <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.03em', lineHeight: 1.1, marginBottom: 8 }}>
            {greeting}, {greetEmoji}<br />
            <span style={{ color: 'var(--accent)' }}>{user?.username}</span>
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 24, maxWidth: 420, lineHeight: 1.6 }}>
            Your workspace is ready — here's what needs attention today.
          </p>
          {/* Quick status row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            {[
              { label: 'Next Task', val: todos[0]?.title || 'No active tasks', sub: todos[0]?.priority || 'Clear!', page: 'todos' },
              { label: 'LeetCode', val: `${lcSolved}/${lcTotal}`, sub: `${lcPct}% solved`, page: 'leetcode' },
              { label: 'Habits Today', val: `${habitsLogged}/${habitsData.habits.length}`, sub: habitsLogged === habitsData.habits.length && habitsData.habits.length > 0 ? '🔥 Complete!' : 'done', page: 'habits' },
            ].map(({ label, val, sub, page }) => (
              <button key={page} onClick={() => setActive(page)} style={{
                background: 'var(--bg)', border: '1.5px solid var(--glass-border)',
                borderRadius: 18, padding: '14px 16px', cursor: 'pointer', textAlign: 'left',
                transition: 'all 0.15s',
              }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(107,92,231,0.3)'; e.currentTarget.style.background = 'rgba(107,92,231,0.04)' }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--glass-border)'; e.currentTarget.style.background = 'var(--bg)' }}
              >
                <div style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>{label}</div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{val}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{sub}</div>
              </button>
            ))}
          </div>
        </div>

        {/* ── Your Activities section ── */}
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 14 }}>
            <h2 style={{ fontWeight: 700, fontSize: '1.15rem', color: 'var(--text)' }}>Your activities today</h2>
            <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-muted)' }}>({todos.length + todayBlocks.length})</span>
          </div>
          <div style={{ display: 'flex', gap: 14 }}>
            <ActivityCard
              label="Kanban Board" sublabel="Active tasks" color="var(--pastel-mint)"
              icon={CheckSquare} rating="4.9" page="todos" setActive={setActive}
            />
            <ActivityCard
              label="LeetCode" sublabel="DSA practice" color="var(--pastel-pink)"
              icon={Code2} rating="4.8" page="leetcode" setActive={setActive}
            />
            <ActivityCard
              label="Flashcards" sublabel="Spaced review" color="var(--pastel-lavender)"
              icon={BookMarked} page="flashcards" setActive={setActive}
            />
          </div>
        </div>

        {/* ── Learning Progress ── */}
        <div>
          <h2 style={{ fontWeight: 700, fontSize: '1.15rem', color: 'var(--text)', marginBottom: 14 }}>Learning progress</h2>
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <StatTile label="Tasks done" value={todoDone} color="var(--pastel-mint)" page="todos" setActive={setActive} />
            <StatTile label="LC solved" value={lcSolved} color="var(--pastel-yellow)" page="leetcode" setActive={setActive} />
            <StatTile label="Habits" value={habitsLogged} color="var(--pastel-lavender)" page="habits" setActive={setActive} />
            <StatTile label="Notes" value={stats?.notes || 0} color="var(--pastel-sky)" page="notes" setActive={setActive} />
          </div>

          {/* Active task progress bar */}
          {todos.length > 0 && (
            <button onClick={() => setActive('todos')} style={{
              width: '100%', background: 'var(--pastel-yellow)', borderRadius: 20,
              padding: '18px 20px', border: 'none', cursor: 'pointer', textAlign: 'left',
              marginBottom: 10, transition: 'all 0.2s',
            }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ClipboardList size={15} color="var(--pastel-text, #555)" />
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--pastel-text, #555)' }}>Kanban</span>
                </div>
                <ArrowUpRight size={14} color="var(--pastel-text, #555)" />
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                {todoDone}/{todoTotal} tasks
              </div>
              <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--pastel-text, #111)', marginBottom: 10 }}>
                {todos[0]?.title || 'All tasks complete'}
              </div>
              <div style={{ height: 5, background: 'rgba(0,0,0,0.1)', borderRadius: 99, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${todoTotal > 0 ? (todoDone / todoTotal) * 100 : 0}%`, background: 'var(--pastel-text, #555)', borderRadius: 99, transition: 'width 1s ease' }} />
              </div>
            </button>
          )}

          {/* Prep checklist mini row */}
          <button onClick={() => setActive('hld')} style={{
            width: '100%', background: 'var(--pastel-peach)', borderRadius: 20,
            padding: '18px 20px', border: 'none', cursor: 'pointer', textAlign: 'left',
            transition: 'all 0.2s',
          }}
            onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <BookOpen size={15} color="var(--pastel-text, #555)" />
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--pastel-text, #555)' }}>System Design</span>
              </div>
              <ArrowUpRight size={14} color="var(--pastel-text, #555)" />
            </div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--pastel-text, #111)' }}>HLD & Architecture</div>
          </button>
        </div>

        {/* ── Quick Access grid ── */}
        <div>
          <h2 style={{ fontWeight: 700, fontSize: '1.15rem', color: 'var(--text)', marginBottom: 14 }}>Quick access</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
            {QUICK_LINKS.map(({ label, icon: Icon, page, color }) => (
              <button key={page} onClick={() => setActive(page)} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                background: 'var(--card)', border: '1.5px solid var(--glass-border)',
                borderRadius: 16, padding: '12px 14px', cursor: 'pointer', textAlign: 'left',
                transition: 'all 0.15s',
              }}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 24px rgba(0,0,0,0.09)' }}
                onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none' }}
              >
                <div style={{ width: 32, height: 32, borderRadius: 10, background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Icon size={15} color={color} />
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── RIGHT COLUMN ──────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 96 }}>

        {/* Calendar */}
        <MiniCalendar />

        {/* Today's schedule */}
        <div style={{ background: 'var(--card)', borderRadius: 24, padding: '18px', border: '1.5px solid var(--glass-border)', boxShadow: 'var(--glass-shadow)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h3 style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text)' }}>Today's schedule</h3>
            <button onClick={() => setActive('timetable')} style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600, color: 'var(--accent)' }}>
              View all <ArrowRight size={12} />
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {todayBlocks.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>No blocks today</div>
            ) : (
              todayBlocks.map(b => (
                <ScheduleItem
                  key={b.id} icon={CalendarDays}
                  title={b.title}
                  subtitle={`${b.start_time} – ${b.end_time}`}
                  onClick={() => setActive('timetable')}
                />
              ))
            )}
            {/* Static items if empty */}
            {todayBlocks.length === 0 && (
              <>
                <ScheduleItem icon={BookOpen} title="System Design review" subtitle="Add to timetable" onClick={() => setActive('timetable')} />
                <ScheduleItem icon={Code2} title="LeetCode session" subtitle="Add to timetable" onClick={() => setActive('leetcode')} />
                <ScheduleItem icon={ClipboardList} title="Prep checklist" subtitle="Add to timetable" onClick={() => setActive('prep')} />
              </>
            )}
          </div>
        </div>

        {/* Habits strip */}
        <div style={{ background: 'var(--card)', borderRadius: 24, padding: '18px', border: '1.5px solid var(--glass-border)', boxShadow: 'var(--glass-shadow)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h3 style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text)' }}>Habits</h3>
            <button onClick={() => setActive('habits')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 4 }}>
              Open <ArrowRight size={12} />
            </button>
          </div>
          {habitsData.habits.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '16px 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>No habits yet</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {habitsData.habits.slice(0, 4).map(h => {
                const done = (habitsData.logs[h.id] || []).includes(todayKey)
                return (
                  <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: done ? `${h.color || '#10b981'}12` : 'var(--bg)', borderRadius: 12, border: `1.5px solid ${done ? `${h.color || '#10b981'}30` : 'var(--glass-border)'}` }}>
                    <span style={{ fontSize: '1rem' }}>{h.emoji}</span>
                    <span style={{ flex: 1, fontWeight: 600, fontSize: '0.82rem', color: 'var(--text)', textDecoration: done ? 'line-through' : 'none', opacity: done ? 0.55 : 1 }}>{h.name}</span>
                    <div style={{ width: 18, height: 18, borderRadius: '50%', border: `2px solid ${done ? h.color || '#10b981' : 'var(--border-strong)'}`, background: done ? (h.color || '#10b981') : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {done && <span style={{ color: '#fff', fontSize: '0.6rem', fontWeight: 700 }}>✓</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* AI CTA */}
        <button onClick={() => setActive('ai')} style={{
          background: 'linear-gradient(135deg, #6B5CE7, #a78bfa)',
          borderRadius: 24, padding: '20px', border: 'none', cursor: 'pointer', textAlign: 'left',
          boxShadow: '0 4px 24px rgba(107,92,231,0.3)', transition: 'all 0.2s',
        }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 32px rgba(107,92,231,0.4)' }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 24px rgba(107,92,231,0.3)' }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div style={{ width: 40, height: 40, borderRadius: 14, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Sparkles size={18} color="#fff" />
            </div>
            <ArrowUpRight size={16} color="rgba(255,255,255,0.7)" />
          </div>
          <div style={{ marginTop: 14, fontWeight: 700, fontSize: '1rem', color: '#fff' }}>Ask Base Camp</div>
          <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.7)', marginTop: 4 }}>Briefings, planning, prep strategy</div>
        </button>
      </div>
    </div>
  )
}
