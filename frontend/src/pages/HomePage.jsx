import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import {
  CheckSquare, Code2, FileText, Bookmark, Mail,
  ArrowRight, Sparkles, BookOpen,
  NotebookText, SquareTerminal, Timer,
  BookMarked, FlameIcon, ClipboardList, Clock, ArrowUpRight,
  Cat, Tent, Gamepad2, Heart, Cookie, CircleDollarSign
} from 'lucide-react'
import { useAuth } from '../hooks/AuthContext'
import { AnimatedNumber } from '../components/shared'
import { useStudyCompanion } from '../hooks/useStudyCompanion'

function BentoStat({ label, value, max, icon: Icon, color, page, setActive }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0
  return (
    <button onClick={() => setActive(page)} className="group relative overflow-hidden rounded-2xl p-5 text-left transition-all duration-200 hover:-translate-y-0.5"
      style={{ background: 'var(--card)', border: '1px solid var(--glass-border)', boxShadow: 'var(--glass-shadow)', borderLeft: `2px solid ${color}` }}>
      <div className="flex items-start justify-between gap-3">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `color-mix(in srgb, ${color} 10%, transparent)`, color }}>
          <Icon size={17} />
        </div>
        <ArrowUpRight size={13} className="text-foreground-muted opacity-0 group-hover:opacity-100 transition-opacity" style={{ color }} />
      </div>
      <div className="mt-4">
        <div className="flex items-baseline gap-1">
          <AnimatedNumber value={value} className="text-2xl font-semibold tracking-tight text-foreground" />
          {max !== null && max > 0 && <span className="text-xs font-medium text-foreground-muted">/{max}</span>}
        </div>
        <p className="text-[0.68rem] font-semibold text-foreground-muted mt-1 uppercase tracking-[0.1em]">{label}</p>
      </div>
      {max !== null && max > 0 && (
        <div className="h-0.5 w-full rounded-full mt-4 overflow-hidden" style={{ background: 'var(--border)' }}>
          <div className="h-full rounded-full transition-all duration-1000 ease-out" style={{ width: `${pct}%`, backgroundColor: color }} />
        </div>
      )}
    </button>
  )
}

function ProgressRing({ value, max, color, size = 80, stroke = 6 }) {
  const pct = max > 0 ? Math.min(value / max, 1) : 0
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  return (
    <svg width={size} height={size} className="transform -rotate-90 shrink-0">
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="currentColor" className="text-border" strokeWidth={stroke} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${circ * pct} ${circ}`} strokeLinecap="round"
        className="transition-all duration-1000 ease-out" />
    </svg>
  )
}

function LiveClock() {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const sec = now.toLocaleTimeString([], { second: '2-digit' })
  const date = now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

  return (
    <div className="rounded-2xl p-6 flex flex-col justify-between" style={{ background: 'var(--card)', border: '1px solid var(--glass-border)', boxShadow: 'var(--glass-shadow)' }}>
      <div className="flex items-center justify-between gap-3 mb-auto">
        <div className="flex items-center gap-2 text-[0.62rem] font-bold uppercase tracking-[0.15em] text-foreground-muted">
          <Clock size={12} style={{ color: 'var(--accent)' }} />
          Local
        </div>
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
      </div>
      <div className="mt-6">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-5xl md:text-6xl font-semibold leading-none tracking-tight text-foreground">
            {time}
          </span>
          <span className="font-mono text-lg text-foreground-muted">{sec}s</span>
        </div>
        <div className="mt-3 text-sm text-foreground-muted font-medium">{date}</div>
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

  const PET_ICONS = { cat: Cat, penguin: Tent, dino: Gamepad2 }
const PET_COLORS = { cat: '#ffb74d', penguin: '#3b3bff', dino: '#42f554' }

function CompanionWidget({ setActive }) {
  const { state, petAnimal, feedAnimal, nextLevelXp } = useStudyCompanion()
  const PetIcon = PET_ICONS[state.activePet] || Cat
  const petColor = PET_COLORS[state.activePet] || '#ffb74d'
  return (
    <button onClick={() => setActive('companion')} className="card flex flex-col gap-3 text-left group">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${petColor}15`, color: petColor }}>
            <PetIcon size={17} />
          </div>
          <div>
            <h2 className="font-heading text-sm font-semibold text-foreground tracking-tight">{state.petName}</h2>
            <p className="text-[0.6rem] text-foreground-muted font-medium uppercase tracking-wider">Lvl {state.level}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-bold text-yellow-500">
          <CircleDollarSign size={12} /> {state.coins}
        </div>
      </div>

      <div className="flex items-center justify-center py-2">
        <div className="animate-bounce" style={{ animationDuration: '2s' }}>
          <PetIcon size={36} color={petColor} />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-[0.6rem] font-bold text-foreground-muted">
          <span>XP</span>
          <span>{state.xp}/{nextLevelXp}</span>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
          <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${Math.min((state.xp / nextLevelXp) * 100, 100)}%` }} />
        </div>
      </div>

      <div className="flex gap-1.5 mt-1" onClick={e => e.stopPropagation()}>
        <button onClick={petAnimal} className="flex-1 bg-[var(--glass-layer)] rounded-lg py-1.5 text-[0.65rem] font-bold flex items-center justify-center gap-1 hover:bg-[var(--glass-hover)] transition">
          <Heart size={11} /> Pet
        </button>
        <button onClick={() => feedAnimal('lofi_boba')} className="flex-1 bg-[var(--glass-layer)] rounded-lg py-1.5 text-[0.65rem] font-bold flex items-center justify-center gap-1 hover:bg-[var(--glass-hover)] transition">
          <Cookie size={11} /> Feed
        </button>
      </div>
    </button>
  )
}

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
    { label: 'Prep Checklist',icon: ClipboardList,   page: 'prep',      color: '#10b981' },
    { label: 'Flashcards',    icon: BookMarked,      page: 'flashcards',color: '#8b5cf6' },
  ]

  const todayKey = new Date().toISOString().split('T')[0]
  const habitsLogged = habitsData.habits.filter(h => (habitsData.logs[h.id] || []).includes(todayKey)).length
  const nextTask = todos[0]
  const nextBlock = todayBlocks[0]

  return (
    <div className="flex flex-col gap-5 pb-6">

      {/* ── Hero + Clock Bento ── */}
      <section className="grid grid-cols-1 xl:grid-cols-[1.4fr_0.6fr] gap-5">
        <div className="relative overflow-hidden rounded-2xl p-7 md:p-9"
          style={{ background: 'var(--card)', border: '1px solid var(--glass-border)', boxShadow: 'var(--glass-shadow-lg)' }}>
          <div className="absolute top-0 left-[15%] right-[15%] h-px" style={{ background: 'linear-gradient(90deg, transparent, var(--accent), transparent)', opacity: 0.2 }} />
          <div className="absolute -right-32 -top-32 h-80 w-80 rounded-full opacity-[0.03]" style={{ background: 'var(--accent)' }} />

          <div className="relative z-10 flex min-h-[240px] flex-col justify-between gap-8">
            <div>
              <div className="mb-5 flex items-center gap-2.5 text-[0.62rem] font-bold uppercase tracking-[0.15em] text-foreground-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Base Camp
              </div>
              <h1 className="font-heading max-w-3xl text-4xl font-semibold leading-[1.1] tracking-tight text-foreground md:text-[3.4rem]">
                {greeting},<br />
                <span style={{ color: 'var(--accent)' }}>{user?.username}</span>
              </h1>
              <p className="mt-4 max-w-xl text-sm font-medium leading-relaxed text-foreground-muted">
                Your workspace is ready. Here's what needs attention today.
              </p>
            </div>

            {/* Quick status cards */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <button onClick={() => setActive('todos')} className="rounded-xl p-4 text-left transition-all hover:-translate-y-0.5" style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
                <div className="mb-2 text-[0.6rem] font-bold uppercase tracking-[0.12em] text-foreground-muted">Next Task</div>
                <div className="truncate text-sm font-semibold text-foreground">{nextTask?.title || 'No active tasks'}</div>
                <div className="mt-1 text-xs text-foreground-muted">{nextTask ? nextTask.priority : 'Kanban is clear'}</div>
              </button>
              <button onClick={() => setActive('timetable')} className="rounded-xl p-4 text-left transition-all hover:-translate-y-0.5" style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
                <div className="mb-2 text-[0.6rem] font-bold uppercase tracking-[0.12em] text-foreground-muted">Next Block</div>
                <div className="truncate text-sm font-semibold text-foreground">{nextBlock?.title || 'Open schedule'}</div>
                <div className="mt-1 text-xs text-foreground-muted">{nextBlock ? `${nextBlock.start_time} – ${nextBlock.end_time}` : 'No blocks today'}</div>
              </button>
              <button onClick={() => setActive('habits')} className="rounded-xl p-4 text-left transition-all hover:-translate-y-0.5" style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
                <div className="mb-2 text-[0.6rem] font-bold uppercase tracking-[0.12em] text-foreground-muted">Habits</div>
                <div className="text-sm font-semibold text-foreground">{habitsLogged}/{habitsData.habits.length} done</div>
                <div className="mt-2 h-1 overflow-hidden rounded-full" style={{ background: 'var(--border)' }}>
                  <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${habitsData.habits.length ? (habitsLogged / habitsData.habits.length) * 100 : 0}%` }} />
                </div>
              </button>
            </div>
          </div>
        </div>

        <LiveClock />
      </section>

      {/* ── Stats row ── */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <BentoStat label="Emails" value={stats?.interview_emails || 0} max={null} icon={Mail} color="#ec4899" page="gmail" setActive={setActive} />
        <BentoStat label="LC Solved" value={lcSolved} max={lcTotal} icon={Code2} color="#8b5cf6" page="leetcode" setActive={setActive} />
        <BentoStat label="Tasks Done" value={todoDone} max={todoTotal} icon={CheckSquare} color="#10b981" page="todos" setActive={setActive} />
        <BentoStat label="Notes" value={stats?.notes || 0} max={null} icon={FileText} color="#3b82f6" page="notes" setActive={setActive} />
        <BentoStat label="Bookmarks" value={stats?.bookmarks || 0} max={null} icon={Bookmark} color="#f97316" page="bookmarks" setActive={setActive} />
      </section>

      {/* ── Study Companion Bento ── */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.4fr_0.6fr]">
        <CompanionWidget setActive={setActive} />
        <div className="hidden xl:flex items-center justify-center rounded-2xl" style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', boxShadow: 'var(--glass-shadow)' }}>
          <span className="text-xs text-foreground-muted font-medium">Click the pet to open the full Study Pet room</span>
        </div>
      </section>

      {/* ── Priority + Progress bento ── */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="card flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-lg font-semibold text-foreground tracking-tight">Priority Stack</h2>
              <p className="text-xs text-foreground-muted mt-0.5">Today's tasks</p>
            </div>
            <button onClick={() => setActive('todos')} className="btn btn-glass text-xs gap-1.5">Kanban <ArrowRight size={12} /></button>
          </div>

          {todos.length === 0 ? (
            <div className="rounded-xl p-8 text-center text-sm font-medium text-foreground-muted" style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
              All clear. No active tasks.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {todos.map((t, i) => (
                <div key={t.id} className="flex items-center gap-3 rounded-xl p-3.5" style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[0.7rem] font-semibold text-foreground-muted" style={{ background: 'var(--glass)' }}>{i + 1}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-foreground">{t.title}</div>
                    <div className="mt-0.5 text-xs text-foreground-muted">{t.status}</div>
                  </div>
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: priorityColor[t.priority] || '#64748b' }} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* LeetCode */}
          <div className="card flex flex-col">
            <div className="mb-5 flex items-center justify-between">
              <div>
                  <h2 className="font-heading text-lg font-semibold text-foreground tracking-tight">LeetCode</h2>
                <p className="text-xs text-foreground-muted mt-0.5">Progress</p>
              </div>
              <button onClick={() => setActive('leetcode')} className="icon-btn"><ArrowRight size={14} /></button>
            </div>
            <div className="flex items-center gap-5">
              <div className="relative shrink-0">
                <ProgressRing value={lcSolved} max={lcTotal || 1} color="var(--accent)" size={88} stroke={7} />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-semibold text-foreground leading-none">{overallPct}%</span>
                  <span className="mt-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-foreground-muted">done</span>
                </div>
              </div>
              <div className="flex-1 space-y-3">
                {[
                  { key: 'done', label: 'Solved', color: '#10b981' },
                  { key: 'in_progress', label: 'Active', color: '#f59e0b' },
                  { key: 'todo', label: 'Todo', color: '#64748b' },
                ].map(({ key, label, color }) => (
                  <div key={key}>
                    <div className="mb-1 flex items-end justify-between">
                      <span className="text-xs font-medium text-foreground-muted">{label}</span>
                      <span className="text-xs font-bold" style={{ color }}>{stats?.leetcode?.[key] || 0}</span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full" style={{ background: 'var(--border)' }}>
                      <div className="h-full rounded-full" style={{ width: `${lcTotal > 0 ? ((stats?.leetcode?.[key] || 0) / lcTotal) * 100 : 0}%`, backgroundColor: color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* AI CTA */}
          <button onClick={() => setActive('ai')} className="group card flex flex-col justify-between text-left">
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl text-white"
                style={{ background: 'var(--accent)', boxShadow: '0 4px 16px rgba(var(--accent-rgb), 0.2)' }}>
                <Sparkles size={18} />
              </div>
              <ArrowUpRight size={15} className="text-foreground-muted transition group-hover:text-foreground" />
            </div>
            <div className="mt-6">
              <h2 className="font-heading text-lg font-semibold text-foreground tracking-tight">Ask Base Camp</h2>
              <p className="mt-1.5 text-[0.8rem] leading-relaxed text-foreground-muted">Briefings, planning, prep strategy, code review.</p>
            </div>
          </button>
        </div>
      </section>

      {/* ── Schedule + Habits ── */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card flex flex-col">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-heading text-lg font-semibold text-foreground tracking-tight">Schedule</h2>
              <p className="text-xs text-foreground-muted mt-0.5">Today's blocks</p>
            </div>
            <button onClick={() => setActive('timetable')} className="btn btn-glass text-xs gap-1.5">Edit <ArrowRight size={12} /></button>
          </div>
          {todayBlocks.length === 0 ? (
            <div className="rounded-xl p-8 text-center text-sm font-medium text-foreground-muted" style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
              No blocks today.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {todayBlocks.map(b => (
                <div key={b.id} className="flex items-center gap-3 rounded-xl p-3.5" style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
                  <div className="h-9 w-1 rounded-full" style={{ backgroundColor: b.color || '#3b82f6' }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-foreground">{b.title}</div>
                    <div className="mt-0.5 text-xs text-foreground-muted">{b.start_time} – {b.end_time}</div>
                  </div>
                  <span className="rounded-lg px-2 py-0.5 text-[0.6rem] font-bold" style={{ backgroundColor: `${b.color || '#3b82f6'}10`, color: b.color || '#3b82f6' }}>{b.category}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card flex flex-col">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-heading text-lg font-semibold text-foreground tracking-tight">Habits</h2>
              <p className="text-xs text-foreground-muted mt-0.5">Streaks</p>
            </div>
            <button onClick={() => setActive('habits')} className="btn btn-glass text-xs gap-1.5">Open <ArrowRight size={12} /></button>
          </div>
          {habitsData.habits.length === 0 ? (
            <div className="rounded-xl p-8 text-center text-sm font-medium text-foreground-muted" style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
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
                  <div key={h.id} className="flex items-center gap-3 rounded-xl p-3.5" style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
                    <span className="text-base shrink-0">{h.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <div className={`truncate text-sm font-semibold ${logged ? 'text-foreground-muted line-through' : 'text-foreground'}`}>{h.name}</div>
                      <div className="mt-0.5 text-xs text-foreground-muted">{streak > 0 ? `${streak} day streak` : 'No streak'}</div>
                    </div>
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2" style={{ backgroundColor: logged ? (h.color || '#10b981') : 'transparent', borderColor: logged ? (h.color || '#10b981') : 'var(--border-strong)' }}>
                      {logged && <CheckSquare size={10} className="text-white" strokeWidth={3} />}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* ── Quick Access grid ── */}
      <section>
        <div className="mb-3 flex items-center justify-between px-1">
          <h3 className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-foreground-muted">Quick Access</h3>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {QUICK_LINKS.map(({ label, icon: Icon, page, color }) => (
            <button key={page} onClick={() => setActive(page)} className="group flex items-center gap-3 rounded-xl p-3 text-left transition-all duration-200 hover:-translate-y-0.5"
              style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `${color}10`, color }}>
                <Icon size={16} />
              </div>
              <span className="min-w-0 truncate text-[0.8rem] font-semibold text-foreground">{label}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
