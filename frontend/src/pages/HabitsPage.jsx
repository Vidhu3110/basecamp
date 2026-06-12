import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { Plus, Flame, Check, Trash2, X, AlertTriangle } from 'lucide-react'
import { Card, Button, Input, Badge, EmptyState } from '../components/shared'
import { motion, AnimatePresence } from 'framer-motion'

const COLORS = ['#8b5cf6','#ec4899','#10b981','#f59e0b','#3b82f6','#ef4444','#06b6d4','#a855f7']
const EMOJIS = ['💪','📚','🏃','💧','🧘','🎯','🌙','✍️','🥗','💻','🎵','🌅']

function getTodayStr() { return new Date().toISOString().split('T')[0] }
function getLast7() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i))
    return d.toISOString().split('T')[0]
  })
}

export default function HabitsPage() {
  const [habits, setHabits] = useState([])
  const [logs, setLogs] = useState({}) // { habitId: [date,...] }
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('💪')
  const [color, setColor] = useState(COLORS[0])
  const today = getTodayStr()
  const last7 = getLast7()

  useEffect(() => { loadHabits() }, [])

  const loadHabits = async () => {
    const res = await api.get('/habits')
    if (res.ok) {
      const data = await res.json()
      setHabits(data.habits || [])
      setLogs(data.logs || {})
    }
  }

  const addHabit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    const res = await api.post('/habits', { name, emoji, color })
    if (res.ok) { 
      setShowAdd(false)
      setName('')
      loadHabits() 
    }
  }

  const toggleLog = async (habitId) => {
    const isAlreadyDone = isLogged(habitId, today)
    const currentStreak = streak(habitId)
    const newStreak = isAlreadyDone ? currentStreak - 1 : currentStreak + 1

    const res = await api.post(`/habits/${habitId}/log`, { date: today })
    if (res.ok) {
      loadHabits()
      if (!isAlreadyDone) {
        window.dispatchEvent(new CustomEvent('study-activity', { detail: { type: 'habit_done' } }))
      }
      if (!isAlreadyDone && (newStreak === 7 || newStreak === 30 || newStreak === 100)) {
        import('canvas-confetti').then((confettiModule) => {
          const confetti = confettiModule.default || confettiModule
          confetti({
            particleCount: 150,
            spread: 80,
            origin: { y: 0.6 }
          })
        })
      }
    }
  }

  const deleteHabit = async (id) => {
    const res = await api.delete(`/habits/${id}`)
    if (res.ok) loadHabits()
  }

  const isLogged = (habitId, date) => (logs[habitId] || []).includes(date)
  const streak = (habitId) => {
    let s = 0
    const d = new Date()
    while (isLogged(habitId, d.toISOString().split('T')[0])) { s++; d.setDate(d.getDate()-1) }
    return s
  }

  const longestStreak = habits.length > 0 ? Math.max(...habits.map(h => streak(h.id))) : 0

  return (
    <div className="mx-auto flex max-w-content flex-col gap-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">Habits Tracker</h1>
          <p className="text-foreground-muted text-sm font-medium">Build consistency and monitor your daily streaks</p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="gap-1.5 text-xs font-bold shadow-sm">
          <Plus size={16} /> New Habit
        </Button>
      </div>

      {/* Longest streak banner */}
      {habits.length > 0 && (
        <Card hoverable={false} className="bg-accent-light/10 border-accent/20 relative overflow-hidden p-6">
          <div className="absolute top-0 right-0 h-32 w-32 rounded-full bg-accent/5 blur-2xl pointer-events-none" />
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-amber-500/10 text-amber-500 shrink-0">
              <Flame size={30} className="animate-pulse" />
            </div>
            <div>
              <div className="text-[0.62rem] font-bold uppercase tracking-wider text-foreground-muted">Longest Active Streak</div>
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-foreground font-heading">{longestStreak}</span>
                <span className="text-xs font-semibold text-foreground-muted">days of consistency</span>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Add modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <Card hoverable={false} className="w-full max-w-md p-6 relative overflow-hidden" style={{ background: 'var(--surface)', border: '1px solid var(--glass-border)' }}>
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-border/20">
              <h3 className="text-sm font-black text-foreground font-heading">New Habit</h3>
              <Button variant="ghost" onClick={() => setShowAdd(false)} className="p-1 rounded-lg text-foreground-muted hover:text-foreground bg-transparent border-none"><X size={16} /></Button>
            </div>
            <form onSubmit={addHabit} className="flex flex-col gap-4">
              <Input value={name} onChange={e => setName(e.target.value)} placeholder="Habit name..." required className="w-full text-xs font-semibold" />
              <div>
                <p className="text-[0.62rem] font-black text-foreground-muted uppercase tracking-widest block mb-2">Emoji</p>
                <div className="flex flex-wrap gap-2">
                  {EMOJIS.map(em => (
                    <button type="button" key={em} onClick={() => setEmoji(em)} 
                      className={`w-9 h-9 rounded-xl border text-lg flex items-center justify-center transition-all ${emoji === em ? 'border-accent bg-accent-light text-accent' : 'border-border bg-glass hover:bg-glass-hover text-foreground'}`}>
                      {em}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[0.62rem] font-black text-foreground-muted uppercase tracking-widest block mb-2">Color</p>
                <div className="flex gap-2">
                  {COLORS.map(c => (
                    <button type="button" key={c} onClick={() => setColor(c)} 
                      className={`w-7 h-7 rounded-full border-2 transition-all ${color === c ? 'border-white ring-2 ring-accent' : 'border-transparent'}`} 
                      style={{ backgroundColor: c }} 
                    />
                  ))}
                </div>
              </div>
              <div className="flex gap-2 justify-end mt-4 pt-3 border-t border-border/20">
                <Button variant="secondary" type="button" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button type="submit">Add Habit</Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Habit grid */}
      {habits.length === 0 ? (
        <EmptyState 
          icon={Flame}
          iconColor="var(--hue-habits)"
          title="No habits yet"
          description="Add your first habit to start tracking"
          actionLabel="New Habit"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <div className="overflow-x-auto select-none pb-4">
          <Card hoverable={false} className="min-w-[760px] p-5 flex flex-col gap-3">
            {/* Header row */}
            <div className="grid grid-cols-[1fr_repeat(7,40px)_70px_50px] gap-2.5 items-center px-3 pb-3 border-b border-border/20">
              <span className="text-[0.62rem] font-extrabold uppercase tracking-widest text-foreground-muted">Habit</span>
              {last7.map(d => (
                <span key={d} className="text-[0.65rem] text-foreground-muted text-center font-bold">
                  {new Date(d + 'T12:00').toLocaleDateString('en', { weekday: 'short' })}
                </span>
              ))}
              <span className="text-[0.62rem] font-extrabold uppercase tracking-widest text-foreground-muted text-center">Streak</span>
              <span />
            </div>

            {/* List */}
            <div className="flex flex-col gap-2">
              {habits.map(h => {
                const isHabitStreak = streak(h.id)
                return (
                  <div key={h.id} className="grid grid-cols-[1fr_repeat(7,40px)_70px_50px] gap-2.5 items-center p-3 rounded-xl border border-border/20 bg-background/20 hover:bg-background/40 hover:border-border/40 transition-all">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl flex items-center justify-center text-base shrink-0" style={{ background: `color-mix(in srgb, ${h.color} 12%, transparent)`, color: h.color }}>
                        {h.emoji}
                      </div>
                      <span className="text-xs font-bold text-foreground">{h.name}</span>
                    </div>

                    {last7.map(d => {
                      const done = isLogged(h.id, d)
                      const isToday = d === today
                      return (
                        <div key={d} className="flex justify-center">
                          <motion.button 
                            key={d} 
                            onClick={isToday ? () => toggleLog(h.id) : undefined}
                            whileTap={isToday ? { scale: 0.9 } : undefined}
                            className={`w-9 h-9 rounded-xl border flex items-center justify-center ${isToday ? 'cursor-pointer' : 'cursor-default'} transition-all`}
                            style={{ 
                              borderColor: done ? 'transparent' : isToday ? h.color : 'var(--border)', 
                              background: done ? h.color : 'transparent',
                              boxShadow: done ? `0 2px 10px color-mix(in srgb, ${h.color} 40%, transparent)` : 'none'
                            }}
                          >
                            <AnimatePresence>
                              {done && (
                                <motion.div
                                  initial={{ scale: 0, rotate: -45 }}
                                  animate={{ scale: 1, rotate: 0 }}
                                  exit={{ scale: 0, rotate: -45 }}
                                  transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                                >
                                  <Check size={14} className="text-white" strokeWidth={3} />
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </motion.button>
                        </div>
                      )
                    })}

                    <div className="text-center">
                      <span className="text-sm font-extrabold" style={{ color: h.color }}>{isHabitStreak}</span>
                      <span className="text-[0.62rem] text-foreground-muted block font-semibold leading-none mt-0.5">days</span>
                    </div>

                    <div className="flex justify-end">
                      <Button 
                        variant="ghost" 
                        onClick={() => deleteHabit(h.id)} 
                        className="w-8 h-8 p-0 border border-red-500/10 hover:border-red-500/20 hover:bg-red-500/10 text-red-500 rounded-lg flex items-center justify-center"
                        title="Delete habit"
                      >
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
