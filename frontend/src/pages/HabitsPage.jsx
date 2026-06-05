import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { Plus, Flame, Check, Trash2, X } from 'lucide-react'

const COLORS = ['#8b5cf6','#ec4899','#06d6a0','#f59e0b','#3b82f6','#ef4444','#06b6d4','#a855f7']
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
    const res = await api.post('/habits', { name, emoji, color })
    if (res.ok) { setShowAdd(false); setName(''); loadHabits() }
  }

  const toggleLog = async (habitId) => {
    const res = await api.post(`/habits/${habitId}/log`, { date: today })
    if (res.ok) loadHabits()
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

  return (
    <div style={{ maxWidth: 900, paddingBottom: 120 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.03em' }}>🔥 Habit Tracker</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 4 }}>Build consistency — one day at a time</p>
        </div>
        <button onClick={() => setShowAdd(true)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 16px', borderRadius: 10, background: 'linear-gradient(135deg, #7c3aed, #a855f7)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem', boxShadow: '0 4px 16px rgba(124,58,237,0.4)' }}>
          <Plus size={16} /> New Habit
        </button>
      </div>

      {/* Add modal */}
      {showAdd && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: 'var(--bg-2)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 20, padding: 28, width: '100%', maxWidth: 420 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
              <h3 style={{ fontWeight: 700, color: 'var(--text)' }}>New Habit</h3>
              <button onClick={() => setShowAdd(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}><X size={18} /></button>
            </div>
            <form onSubmit={addHabit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="Habit name..." required
                style={{ padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(139,92,246,0.25)', background: 'rgba(139,92,246,0.08)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none' }} />
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 8 }}>Emoji</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {EMOJIS.map(em => (
                    <button type="button" key={em} onClick={() => setEmoji(em)} style={{ width: 36, height: 36, borderRadius: 8, border: `2px solid ${emoji === em ? '#8b5cf6' : 'transparent'}`, background: emoji === em ? 'rgba(139,92,246,0.2)' : 'rgba(139,92,246,0.06)', cursor: 'pointer', fontSize: '1.1rem' }}>{em}</button>
                  ))}
                </div>
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 8 }}>Color</p>
                <div style={{ display: 'flex', gap: 8 }}>
                  {COLORS.map(c => (
                    <button type="button" key={c} onClick={() => setColor(c)} style={{ width: 28, height: 28, borderRadius: '50%', background: c, border: `3px solid ${color === c ? 'white' : 'transparent'}`, cursor: 'pointer', boxShadow: color === c ? `0 0 8px ${c}` : 'none' }} />
                  ))}
                </div>
              </div>
              <button type="submit" style={{ padding: '11px', borderRadius: 10, background: 'linear-gradient(135deg, #7c3aed, #a855f7)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem' }}>Add Habit</button>
            </form>
          </div>
        </div>
      )}

      {/* Habit grid */}
      {habits.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
          <Flame size={40} style={{ margin: '0 auto 12px', opacity: 0.3 }} />
          <p style={{ fontWeight: 600 }}>No habits yet</p>
          <p style={{ fontSize: '0.82rem', marginTop: 4 }}>Add your first habit to start tracking</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Header row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr repeat(7, 36px) 60px 40px', gap: 6, alignItems: 'center', padding: '0 12px' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Habit</span>
            {last7.map(d => (
              <span key={d} style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'center', fontWeight: 600 }}>
                {new Date(d + 'T12:00').toLocaleDateString('en', { weekday: 'narrow' })}
              </span>
            ))}
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center' }}>Streak</span>
            <span />
          </div>
          {habits.map(h => (
            <div key={h.id} style={{ display: 'grid', gridTemplateColumns: '1fr repeat(7, 36px) 60px 40px', gap: 6, alignItems: 'center', padding: '12px', borderRadius: 14, background: 'rgba(139,92,246,0.05)', border: '1px solid rgba(139,92,246,0.12)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 32, height: 32, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${h.color}22`, fontSize: '1rem' }}>{h.emoji}</div>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>{h.name}</span>
              </div>
              {last7.map(d => {
                const done = isLogged(h.id, d)
                const isToday = d === today
                return (
                  <button key={d} onClick={isToday ? () => toggleLog(h.id) : undefined}
                    style={{ width: 36, height: 36, borderRadius: 9, border: done ? 'none' : `1px solid ${isToday ? h.color + '55' : 'rgba(139,92,246,0.12)'}`, background: done ? h.color : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: isToday ? 'pointer' : 'default', transition: 'all 0.2s', boxShadow: done ? `0 2px 12px ${h.color}55` : 'none' }}>
                    {done && <Check size={14} color="#fff" />}
                  </button>
                )
              })}
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 800, color: h.color }}>{streak(h.id)}</span>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block' }}>days</span>
              </div>
              <button onClick={() => deleteHabit(h.id)} style={{ width: 32, height: 32, borderRadius: 8, background: 'none', border: '1px solid rgba(239,68,68,0.2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444', opacity: 0.6 }}>
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
