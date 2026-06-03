import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import {
  CheckSquare, Code2, FileText, Bookmark, Mail,
  ArrowRight, Sparkles, Target, BookOpen, TrendingUp,
  NotebookText, SquareTerminal, Timer, CalendarDays,
  BookMarked, FlameIcon, Trophy, ClipboardList, Zap, Clock
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

function StatCard({ label, value, max, icon: Icon, color, page, setActive }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0
  return (
    <button onClick={() => setActive(page)} className="group rounded-2xl border border-border bg-[var(--glass)] p-4 text-left shadow-[var(--glass-shadow)] backdrop-blur-2xl transition-all hover:-translate-y-0.5 hover:border-[var(--color)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color)]" style={{'--color': color}}>
      <div className="flex items-start justify-between gap-3">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--color)]/10 text-[var(--color)]">
          <Icon size={17} />
        </div>
        <ArrowRight size={14} className="text-foreground-muted opacity-0 group-hover:opacity-100 group-hover:text-[var(--color)] transition-all transform group-hover:translate-x-1" />
      </div>
      <div className="flex items-baseline gap-1 mt-5">
        <p className="text-3xl font-semibold tracking-tight text-foreground leading-none">
          {max !== null ? value : value}
        </p>
        {max !== null && max > 0 && (
          <p className="text-sm font-medium text-foreground-muted">/{max}</p>
        )}
      </div>
      <p className="text-xs font-semibold text-foreground-muted mt-1 uppercase tracking-wider">{label}</p>
      {max !== null && max > 0 && (
        <div className="h-1 w-full rounded-full bg-border mt-4 overflow-hidden">
          <div className="h-full rounded-full bg-[var(--color)] transition-all duration-1000 ease-out" style={{ width: `${pct}%` }} />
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
    <svg width={size} height={size} className="transform -rotate-90 shrink-0">
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="currentColor" className="text-border" strokeWidth={stroke} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${circ * pct} ${circ}`} strokeLinecap="round"
        className="transition-all duration-1000 ease-out drop-shadow-sm" />
    </svg>
  )
}

function DigitalClock() {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="rounded-2xl border border-border bg-[var(--glass)] p-5 shadow-[var(--glass-shadow)] backdrop-blur-2xl">
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-foreground-muted">
          <Clock size={14} className="text-[var(--accent)]" />
          Local Time
        </div>
        <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.75)]" />
      </div>
      <div className="font-mono text-5xl md:text-6xl font-semibold leading-none tracking-normal text-foreground">
        {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 text-sm text-foreground-muted">
        <span>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>
        <span className="font-mono text-xs">{now.toLocaleTimeString([], { second: '2-digit' })}s</span>
      </div>
    </div>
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

  const priorityColor = { high: '#ef4444', medium: '#f59e0b', low: '#10b981' }

  const QUICK_LINKS = [
    { label: 'LeetCode',      icon: Code2,          page: 'leetcode',  color: '#f59e0b' },
    { label: 'System Design', icon: BookOpen,        page: 'hld',       color: '#8b5cf6' },
    { label: 'Kanban',        icon: CheckSquare,     page: 'todos',     color: '#10b981' },
    { label: 'Notes',         icon: FileText,        page: 'notes',     color: '#3b82f6' },
    { label: 'Emails',        icon: Mail,            page: 'gmail',     color: '#ec4899' },
    { label: 'Notion',        icon: NotebookText,    page: 'notion',    color: '#64748b' },
    { label: 'Code Editor',   icon: SquareTerminal,  page: 'editor',    color: '#06b6d4' },
    { label: 'Bookmarks',     icon: Bookmark,        page: 'bookmarks', color: '#f97316' },
    { label: 'Pomodoro',      icon: Timer,           page: 'pomodoro',  color: '#ef4444' },
    { label: 'Habits',        icon: FlameIcon,       page: 'habits',    color: '#f59e0b' },
    { label: 'Goals',         icon: Trophy,          page: 'goals',     color: '#8b5cf6' },
    { label: 'Prep Checklist',icon: ClipboardList,   page: 'prep',      color: '#10b981' },
  ]

  const todayKey = new Date().toISOString().split('T')[0]
  const habitsLogged = habitsData.habits.filter(h => (habitsData.logs[h.id] || []).includes(todayKey)).length
  const nextTask = todos[0]
  const nextBlock = todayBlocks[0]
  const dateLabel = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })

  return (
    <div className="flex flex-col gap-5 pb-6">
      <section className="grid grid-cols-1 xl:grid-cols-[1.35fr_0.65fr] gap-5">
        <div className="relative overflow-hidden rounded-3xl border border-border p-6 md:p-8 shadow-[var(--glass-shadow-lg)]"
          style={{ background: 'linear-gradient(135deg, rgba(var(--accent-rgb),0.13), var(--card) 46%, rgba(45,255,191,0.08))' }}>
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent opacity-70" />
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full border border-[var(--glass-border)] opacity-30" />
          <div className="relative z-10 flex min-h-[260px] flex-col justify-between gap-10">
            <div>
              <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-foreground-muted">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.8)]" />
                Base Camp
              </div>
              <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-foreground md:text-6xl">
                {greeting}, {user?.username}
              </h1>
              <p className="mt-4 max-w-2xl text-sm font-medium leading-6 text-foreground-muted md:text-base">
                {dateLabel}. Your workspace is organized around what needs attention now, what is moving, and what can wait.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <button onClick={() => nextTask ? setActive('todos') : setActive('todos')} className="rounded-2xl border border-border bg-[var(--glass)] p-4 text-left backdrop-blur-xl transition hover:border-border-strong">
                <div className="mb-2 text-xs font-bold uppercase tracking-widest text-foreground-muted">Next Task</div>
                <div className="truncate text-sm font-semibold text-foreground">{nextTask?.title || 'No active tasks'}</div>
                <div className="mt-1 text-xs text-foreground-muted">{nextTask ? nextTask.priority : 'Kanban is clear'}</div>
              </button>
              <button onClick={() => setActive('timetable')} className="rounded-2xl border border-border bg-[var(--glass)] p-4 text-left backdrop-blur-xl transition hover:border-border-strong">
                <div className="mb-2 text-xs font-bold uppercase tracking-widest text-foreground-muted">Next Block</div>
                <div className="truncate text-sm font-semibold text-foreground">{nextBlock?.title || 'Open schedule'}</div>
                <div className="mt-1 text-xs text-foreground-muted">{nextBlock ? `${nextBlock.start_time} - ${nextBlock.end_time}` : 'No blocks today'}</div>
              </button>
              <button onClick={() => setActive('habits')} className="rounded-2xl border border-border bg-[var(--glass)] p-4 text-left backdrop-blur-xl transition hover:border-border-strong">
                <div className="mb-2 text-xs font-bold uppercase tracking-widest text-foreground-muted">Habits</div>
                <div className="text-sm font-semibold text-foreground">{habitsLogged}/{habitsData.habits.length} complete</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
                  <div className="h-full rounded-full bg-emerald-400" style={{ width: `${habitsData.habits.length ? (habitsLogged / habitsData.habits.length) * 100 : 0}%` }} />
                </div>
              </button>
            </div>
          </div>
        </div>

        <DigitalClock />
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Emails" value={stats?.interview_emails || 0} max={null} icon={Mail} color="#ec4899" page="gmail" setActive={setActive} />
        <StatCard label="LC Solved" value={lcSolved} max={lcTotal} icon={Code2} color="#8b5cf6" page="leetcode" setActive={setActive} />
        <StatCard label="Tasks Done" value={todoDone} max={todoTotal} icon={CheckSquare} color="#10b981" page="todos" setActive={setActive} />
        <StatCard label="Notes" value={stats?.notes || 0} max={null} icon={FileText} color="#3b82f6" page="notes" setActive={setActive} />
        <StatCard label="Bookmarks" value={stats?.bookmarks || 0} max={null} icon={Bookmark} color="#f97316" page="bookmarks" setActive={setActive} />
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="card flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Today</div>
              <h2 className="mt-1 text-xl font-semibold text-foreground">Priority Stack</h2>
            </div>
            <button onClick={() => setActive('todos')} className="btn btn-glass text-xs">Open Kanban <ArrowRight size={13} /></button>
          </div>

          {todos.length === 0 ? (
            <div className="rounded-2xl border border-border bg-[var(--glass)] p-8 text-center text-sm font-medium text-foreground-muted">
              All clear. No active tasks.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {todos.map((t, i) => (
                <div key={t.id} className="flex items-center gap-3 rounded-2xl border border-border bg-[var(--glass)] p-3.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-background/60 text-xs font-semibold text-foreground-muted">{i + 1}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-foreground">{t.title}</div>
                    <div className="mt-0.5 text-xs text-foreground-muted">{t.status}</div>
                  </div>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: priorityColor[t.priority] || '#64748b' }} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card flex flex-col">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Progress</div>
                <h2 className="mt-1 text-xl font-semibold text-foreground">LeetCode</h2>
              </div>
              <button onClick={() => setActive('leetcode')} className="icon-btn"><ArrowRight size={15} /></button>
            </div>
            <div className="flex items-center gap-6">
              <div className="relative shrink-0">
                <ProgressRing value={lcSolved} max={lcTotal || 1} color="var(--accent)" size={96} stroke={8} />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-semibold text-foreground leading-none">{overallPct}%</span>
                  <span className="mt-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-foreground-muted">done</span>
                </div>
              </div>
              <div className="flex-1 space-y-3">
                {[
                  { key: 'done', label: 'Solved', color: '#10b981' },
                  { key: 'in_progress', label: 'In Progress', color: '#f59e0b' },
                  { key: 'todo', label: 'Todo', color: '#64748b' },
                ].map(({ key, label, color }) => (
                  <div key={key}>
                    <div className="mb-1.5 flex items-end justify-between">
                      <span className="text-xs font-medium text-foreground-muted">{label}</span>
                      <span className="text-xs font-bold" style={{ color }}>{stats?.leetcode?.[key] || 0}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-border">
                      <div className="h-full rounded-full" style={{ width: `${lcTotal > 0 ? ((stats?.leetcode?.[key] || 0) / lcTotal) * 100 : 0}%`, backgroundColor: color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button onClick={() => setActive('ai')} className="group card flex flex-col justify-between text-left">
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-3)] text-[#00111c] shadow-[0_18px_42px_rgba(var(--accent-rgb),0.25)]">
                <Sparkles size={20} />
              </div>
              <Zap size={17} className="text-foreground-muted transition group-hover:text-foreground" />
            </div>
            <div className="mt-8">
              <div className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Assistant</div>
              <h2 className="mt-1 text-xl font-semibold text-foreground">Ask Base Camp</h2>
              <p className="mt-2 text-sm leading-6 text-foreground-muted">Briefings, task planning, prep strategy, code review, and dashboard actions.</p>
            </div>
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card flex flex-col">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Calendar</div>
              <h2 className="mt-1 text-xl font-semibold text-foreground">Schedule</h2>
            </div>
            <button onClick={() => setActive('timetable')} className="btn btn-glass text-xs">Edit <ArrowRight size={13} /></button>
          </div>
          {todayBlocks.length === 0 ? (
            <div className="rounded-2xl border border-border bg-[var(--glass)] p-8 text-center text-sm font-medium text-foreground-muted">
              No blocks today.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {todayBlocks.map(b => (
                <div key={b.id} className="flex items-center gap-3 rounded-2xl border border-border bg-[var(--glass)] p-3.5">
                  <div className="h-10 w-1 rounded-full" style={{ backgroundColor: b.color || '#3b82f6' }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-foreground">{b.title}</div>
                    <div className="mt-0.5 text-xs text-foreground-muted">{b.start_time} - {b.end_time}</div>
                  </div>
                  <span className="rounded-full px-2 py-0.5 text-[0.65rem] font-bold" style={{ backgroundColor: `${b.color || '#3b82f6'}20`, color: b.color || '#3b82f6' }}>{b.category}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card flex flex-col">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Streaks</div>
              <h2 className="mt-1 text-xl font-semibold text-foreground">Habits</h2>
            </div>
            <button onClick={() => setActive('habits')} className="btn btn-glass text-xs">Open <ArrowRight size={13} /></button>
          </div>
          {habitsData.habits.length === 0 ? (
            <div className="rounded-2xl border border-border bg-[var(--glass)] p-8 text-center text-sm font-medium text-foreground-muted">
              No habits yet.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {habitsData.habits.slice(0, 5).map(h => {
                const logged = (habitsData.logs[h.id] || []).includes(todayKey)
                let streak = 0
                const d = new Date()
                while ((habitsData.logs[h.id] || []).includes(d.toISOString().split('T')[0])) { streak++; d.setDate(d.getDate() - 1) }
                return (
                  <div key={h.id} className="flex items-center gap-3 rounded-2xl border border-border bg-[var(--glass)] p-3.5">
                    <span className="text-lg shrink-0">{h.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <div className={`truncate text-sm font-semibold ${logged ? 'text-foreground-muted line-through' : 'text-foreground'}`}>{h.name}</div>
                      <div className="mt-0.5 text-xs text-foreground-muted">{streak > 0 ? `${streak} day streak` : 'No streak yet'}</div>
                    </div>
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2" style={{ backgroundColor: logged ? (h.color || '#10b981') : 'transparent', borderColor: logged ? (h.color || '#10b981') : 'var(--border-strong)' }}>
                      {logged && <CheckSquare size={12} className="text-[#00111c]" strokeWidth={4} />}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between px-1">
          <h3 className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Quick Access</h3>
          <span className="text-xs text-foreground-muted">Everything one tap away</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {QUICK_LINKS.map(({ label, icon: Icon, page, color }) => (
            <button key={page} onClick={() => setActive(page)} className="group flex items-center gap-3 rounded-2xl border border-border bg-[var(--glass)] p-3 text-left backdrop-blur-xl transition hover:-translate-y-0.5 hover:border-border-strong">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color)]/10 text-[var(--color)]" style={{'--color': color}}>
                <Icon size={18} />
              </div>
              <span className="min-w-0 truncate text-sm font-semibold text-foreground">{label}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
