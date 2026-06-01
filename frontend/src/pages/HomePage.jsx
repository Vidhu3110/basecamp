import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import {
  CheckSquare, Code2, FileText, Bookmark, Mail,
  ArrowRight, Sparkles, Target, BookOpen, TrendingUp,
  NotebookText, SquareTerminal, Timer, CalendarDays,
  BookMarked, FlameIcon, Trophy, ClipboardList, Zap
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

function StatCard({ label, value, max, icon: Icon, color, page, setActive }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0
  return (
    <button onClick={() => setActive(page)} style={{
      textAlign: 'left', padding: '20px', cursor: 'pointer', border: '1px solid rgba(139,92,246,0.15)',
      borderRadius: 16, background: 'rgba(139,92,246,0.05)',
      backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
      transition: 'all 0.2s', width: '100%',
    }}
    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(139,92,246,0.1)'; e.currentTarget.style.borderColor = 'rgba(139,92,246,0.3)'; e.currentTarget.style.transform = 'translateY(-2px)' }}
    onMouseLeave={e => { e.currentTarget.style.background = 'rgba(139,92,246,0.05)'; e.currentTarget.style.borderColor = 'rgba(139,92,246,0.15)'; e.currentTarget.style.transform = 'translateY(0)' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ width: 38, height: 38, borderRadius: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${color}22` }}>
          <Icon size={17} style={{ color }} />
        </div>
        <ArrowRight size={13} style={{ color: 'var(--text-muted)', opacity: 0.4 }} />
      </div>
      <p style={{ fontSize: '1.8rem', fontWeight: 800, letterSpacing: '-0.04em', color: 'var(--text)', lineHeight: 1 }}>
        {max !== null ? `${value}` : value}
      </p>
      {max !== null && max > 0 && (
        <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>{value}/{max}</p>
      )}
      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 6 }}>{label}</p>
      {max !== null && max > 0 && (
        <div style={{ height: 3, borderRadius: 99, background: 'rgba(139,92,246,0.12)', overflow: 'hidden', marginTop: 10 }}>
          <div style={{ height: '100%', width: `${pct}%`, borderRadius: 99, background: `linear-gradient(90deg, ${color}, ${color}cc)`, transition: 'width 1.2s ease' }} />
        </div>
      )}
    </button>
  )
}

function ProgressRing({ value, max, color, size = 80, stroke = 7 }) {
  const pct = max > 0 ? Math.min(value / max, 1) : 0
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', flexShrink: 0 }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(139,92,246,0.12)" strokeWidth={stroke} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${circ * pct} ${circ}`} strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 1.2s cubic-bezier(0.4,0,0.2,1)', filter: `drop-shadow(0 0 6px ${color}88)` }} />
    </svg>
  )
}

export default function HomePage({ setActive }) {
  const { user } = useAuth()
  const [stats, setStats]         = useState(null)
  const [todos, setTodos]         = useState([])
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
      setTodayBlocks(Array.isArray(tt) ? tt.filter(b => b.day_of_week === dow).sort((a,b) => a.start_time.localeCompare(b.start_time)).slice(0, 5) : [])
      setHabitsData(h && h.habits ? h : { habits: [], logs: {} })
    }).catch(() => {})
  }, [])

  const hour = new Date().getHours()
  const greeting = hour < 5 ? 'Still grinding' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : hour < 21 ? 'Good evening' : 'Good night'

  const lcSolved = stats?.leetcode?.done || 0
  const lcTotal = Object.values(stats?.leetcode || {}).reduce((a, b) => a + b, 0)
  const todoDone = stats?.todos?.done || 0
  const todoTotal = Object.values(stats?.todos || {}).reduce((a, b) => a + b, 0)
  const overallPct = lcTotal > 0 ? Math.round((lcSolved / lcTotal) * 100) : 0

  const priorityColor = { high: '#ef4444', medium: '#f59e0b', low: '#06d6a0' }

  const QUICK_LINKS = [
    { label: 'LeetCode',      icon: Code2,          page: 'leetcode',  color: '#f59e0b' },
    { label: 'System Design', icon: BookOpen,        page: 'hld',       color: '#8b5cf6' },
    { label: 'Kanban',        icon: CheckSquare,     page: 'todos',     color: '#06d6a0' },
    { label: 'Notes',         icon: FileText,        page: 'notes',     color: '#3b82f6' },
    { label: 'Emails',        icon: Mail,            page: 'gmail',     color: '#ec4899' },
    { label: 'Notion',        icon: NotebookText,    page: 'notion',    color: '#94a3b8' },
    { label: 'Code Editor',   icon: SquareTerminal,  page: 'editor',    color: '#06b6d4' },
    { label: 'Bookmarks',     icon: Bookmark,        page: 'bookmarks', color: '#f97316' },
    { label: 'Pomodoro',      icon: Timer,           page: 'pomodoro',  color: '#ef4444' },
    { label: 'Habits',        icon: FlameIcon,       page: 'habits',    color: '#f59e0b' },
    { label: 'Goals',         icon: Trophy,          page: 'goals',     color: '#8b5cf6' },
    { label: 'Prep Checklist',icon: ClipboardList,   page: 'prep',      color: '#06d6a0' },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', paddingBottom: 24 }}>

      {/* ── HERO ── */}
      <div style={{
        borderRadius: 20, padding: '28px 28px',
        background: 'linear-gradient(135deg, rgba(124,58,237,0.18) 0%, rgba(168,85,247,0.1) 50%, rgba(236,72,153,0.08) 100%)',
        border: '1px solid rgba(139,92,246,0.2)',
        position: 'relative', overflow: 'hidden',
      }}>
        {/* decorative glow */}
        <div style={{ position: 'absolute', top: -40, right: -40, width: 200, height: 200, borderRadius: '50%', background: 'radial-gradient(circle, rgba(168,85,247,0.2) 0%, transparent 70%)', pointerEvents: 'none' }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, position: 'relative' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#06d6a0', display: 'inline-block', boxShadow: '0 0 10px #06d6a0' }} />
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                Base Camp · Online
              </span>
            </div>
            <h1 style={{ fontWeight: 800, fontSize: 'clamp(1.5rem, 3vw, 2.2rem)', letterSpacing: '-0.04em', color: 'var(--text)', lineHeight: 1.1 }}>
              {greeting}, {user?.username} 👋
            </h1>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: 6 }}>
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          {/* LC Ring */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 20px', borderRadius: 14, background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(139,92,246,0.2)', flexShrink: 0 }}>
            <div style={{ position: 'relative' }}>
              <ProgressRing value={lcSolved} max={lcTotal || 1} color="#8b5cf6" size={68} stroke={6} />
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'rotate(0deg)' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#a78bfa' }}>{overallPct}%</span>
              </div>
            </div>
            <div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#a78bfa', letterSpacing: '-0.04em', lineHeight: 1 }}>{lcSolved}<span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>/{lcTotal}</span></div>
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: 2 }}>LC Solved</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── STAT CARDS ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 12 }}>
        <StatCard label="Interview Emails" value={stats?.interview_emails || 0} max={null} icon={Mail} color="#ec4899" page="gmail" setActive={setActive} />
        <StatCard label="LC Solved" value={lcSolved} max={lcTotal} icon={Code2} color="#8b5cf6" page="leetcode" setActive={setActive} />
        <StatCard label="Tasks Done" value={todoDone} max={todoTotal} icon={CheckSquare} color="#06d6a0" page="todos" setActive={setActive} />
        <StatCard label="Notes" value={stats?.notes || 0} max={null} icon={FileText} color="#3b82f6" page="notes" setActive={setActive} />
        <StatCard label="Bookmarks" value={stats?.bookmarks || 0} max={null} icon={Bookmark} color="#f97316" page="bookmarks" setActive={setActive} />
      </div>

      {/* ── MAIN GRID ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* Active Tasks */}
        <div style={{ borderRadius: 16, padding: 20, background: 'rgba(139,92,246,0.05)', border: '1px solid rgba(139,92,246,0.15)', backdropFilter: 'blur(20px)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(6,214,160,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Target size={14} style={{ color: '#06d6a0' }} />
              </div>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)' }}>Active Tasks</span>
            </div>
            <button onClick={() => setActive('todos')} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.78rem', color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}>
              All <ArrowRight size={12} />
            </button>
          </div>
          {todos.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px 0', color: 'var(--text-muted)' }}>
              <CheckSquare size={24} style={{ margin: '0 auto 8px', opacity: 0.3 }} />
              <p style={{ fontSize: '0.82rem' }}>All clear!</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {todos.map(t => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(139,92,246,0.1)' }}>
                  <div style={{ width: 7, height: 7, borderRadius: '50%', flexShrink: 0, background: priorityColor[t.priority] || '#64748b', boxShadow: `0 0 6px ${priorityColor[t.priority] || '#64748b'}66` }} />
                  <span style={{ fontSize: '0.82rem', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text)' }}>{t.title}</span>
                  <span style={{ fontSize: '0.68rem', padding: '2px 8px', borderRadius: 99, background: 'rgba(139,92,246,0.12)', color: '#a78bfa', fontWeight: 600 }}>{t.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* LeetCode Breakdown */}
        <div style={{ borderRadius: 16, padding: 20, background: 'rgba(139,92,246,0.05)', border: '1px solid rgba(139,92,246,0.15)', backdropFilter: 'blur(20px)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(139,92,246,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <TrendingUp size={14} style={{ color: '#8b5cf6' }} />
              </div>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)' }}>LeetCode</span>
            </div>
            <button onClick={() => setActive('leetcode')} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.78rem', color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}>
              View <ArrowRight size={12} />
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
            <div style={{ position: 'relative' }}>
              <ProgressRing value={lcSolved} max={lcTotal || 1} color="#8b5cf6" size={80} stroke={7} />
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#a78bfa', lineHeight: 1 }}>{lcSolved}</span>
                <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>done</span>
              </div>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[
                { key: 'done',        label: 'Solved',      color: '#06d6a0' },
                { key: 'in_progress', label: 'In Progress', color: '#f59e0b' },
                { key: 'todo',        label: 'Todo',        color: '#94a3b8' },
              ].map(({ key, label, color }) => (
                <div key={key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{label}</span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color }}>{stats?.leetcode?.[key] || 0}</span>
                  </div>
                  <div style={{ height: 3, borderRadius: 99, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${lcTotal > 0 ? ((stats?.leetcode?.[key] || 0) / lcTotal) * 100 : 0}%`, background: color, borderRadius: 99, transition: 'width 1.2s ease' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── TODAY'S SCHEDULE + HABITS ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* Today's Timetable */}
        <div style={{ borderRadius: 16, padding: 20, background: 'rgba(139,92,246,0.05)', border: '1px solid rgba(139,92,246,0.15)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(139,92,246,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CalendarDays size={14} style={{ color: '#8b5cf6' }} />
              </div>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)' }}>Today's Schedule</span>
            </div>
            <button onClick={() => setActive('timetable')} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.78rem', color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}>
              Edit <ArrowRight size={12} />
            </button>
          </div>
          {todayBlocks.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              No blocks today — <button onClick={() => setActive('timetable')} style={{ color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>add one</button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {todayBlocks.map(b => (
                <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 10, background: 'rgba(0,0,0,0.2)', borderLeft: `3px solid ${b.color || '#8b5cf6'}` }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.title}</div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{b.start_time} – {b.end_time}</div>
                  </div>
                  <span style={{ fontSize: '0.65rem', padding: '2px 7px', borderRadius: 99, background: `${b.color || '#8b5cf6'}22`, color: b.color || '#8b5cf6', fontWeight: 600, flexShrink: 0 }}>{b.category}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Habits Today */}
        <div style={{ borderRadius: 16, padding: 20, background: 'rgba(139,92,246,0.05)', border: '1px solid rgba(139,92,246,0.15)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(245,158,11,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FlameIcon size={14} style={{ color: '#f59e0b' }} />
              </div>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)' }}>Habits Today</span>
            </div>
            <button onClick={() => setActive('habits')} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.78rem', color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}>
              All <ArrowRight size={12} />
            </button>
          </div>
          {habitsData.habits.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              No habits yet — <button onClick={() => setActive('habits')} style={{ color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>add one</button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {habitsData.habits.slice(0, 5).map(h => {
                const today = new Date().toISOString().split('T')[0]
                const logged = (habitsData.logs[h.id] || []).includes(today)
                // compute streak
                let streak = 0
                const d = new Date()
                while ((habitsData.logs[h.id] || []).includes(d.toISOString().split('T')[0])) { streak++; d.setDate(d.getDate()-1) }
                return (
                  <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 10, background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(139,92,246,0.1)', opacity: logged ? 1 : 0.7 }}>
                    <span style={{ fontSize: '1rem' }}>{h.emoji}</span>
                    <span style={{ flex: 1, fontSize: '0.82rem', color: 'var(--text)', fontWeight: 500 }}>{h.name}</span>
                    {streak > 0 && <span style={{ fontSize: '0.68rem', color: '#f59e0b', fontWeight: 700 }}>🔥{streak}</span>}
                    <div style={{ width: 18, height: 18, borderRadius: '50%', border: `2px solid ${logged ? h.color || '#8b5cf6' : 'rgba(139,92,246,0.2)'}`, background: logged ? h.color || '#8b5cf6' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {logged && <span style={{ fontSize: '0.55rem', color: '#fff', fontWeight: 800 }}>✓</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── QUICK ACCESS ── */}
      <div>
        <h3 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 12 }}>Quick Access</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 10 }}>
          {QUICK_LINKS.map(({ label, icon: Icon, page, color }) => (
            <button key={page} onClick={() => setActive(page)} style={{
              padding: '14px 10px', borderRadius: 14, cursor: 'pointer',
              border: '1px solid rgba(139,92,246,0.12)',
              background: 'rgba(139,92,246,0.04)',
              backdropFilter: 'blur(20px)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = `${color}15`; e.currentTarget.style.borderColor = `${color}44`; e.currentTarget.style.transform = 'translateY(-3px)' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(139,92,246,0.04)'; e.currentTarget.style.borderColor = 'rgba(139,92,246,0.12)'; e.currentTarget.style.transform = 'translateY(0)' }}
            >
              <div style={{ width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${color}22` }}>
                <Icon size={17} style={{ color }} />
              </div>
              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.3 }}>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── AI CTA ── */}
      <button onClick={() => setActive('ai')} style={{
        width: '100%', padding: '20px 24px',
        borderRadius: 16, cursor: 'pointer', border: 'none',
        background: 'linear-gradient(135deg, rgba(124,58,237,0.25) 0%, rgba(168,85,247,0.15) 50%, rgba(236,72,153,0.12) 100%)',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(139,92,246,0.3)',
        boxShadow: '0 0 40px rgba(124,58,237,0.15)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        transition: 'all 0.2s',
      }}
      onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 0 60px rgba(124,58,237,0.3)'; e.currentTarget.style.borderColor = 'rgba(139,92,246,0.5)' }}
      onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 0 40px rgba(124,58,237,0.15)'; e.currentTarget.style.borderColor = 'rgba(139,92,246,0.3)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 44, height: 44, borderRadius: 13, background: 'linear-gradient(135deg, #7c3aed, #ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 20px rgba(124,58,237,0.4)' }}>
            <Sparkles size={20} color="#fff" />
          </div>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text)' }}>AI Assistant</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>Ask anything — prep, code review, strategies</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.68rem', fontWeight: 600, padding: '3px 8px', borderRadius: 99, background: 'rgba(6,214,160,0.15)', color: '#06d6a0', border: '1px solid rgba(6,214,160,0.2)' }}>Always on</span>
          <Zap size={16} style={{ color: '#a78bfa' }} />
        </div>
      </button>
    </div>
  )
}
