import { useState, useEffect, useCallback } from 'react'
import { api } from '../utils/api'
import { Moon, Sun, Zap, Plus, X, Check, Trash2, TrendingUp } from 'lucide-react'
import { Card, Button, Input, PageTransition } from '../components/shared'

const ENERGY_EMOJI = ['', '😴', '😪', '😐', '😊', '⚡']
const ENERGY_LABEL = ['', 'Exhausted', 'Tired', 'Okay', 'Good', 'Great']
const ENERGY_COLOR = ['', 'text-red-400', 'text-orange-400', 'text-yellow-450', 'text-emerald-450', 'text-cyan-405']

function durColor(h) {
  if (h >= 8) return 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
  if (h >= 7) return 'text-green-400 bg-green-500/10 border border-green-500/20'
  if (h >= 6) return 'text-yellow-405 bg-yellow-500/10 border border-yellow-500/20'
  return 'text-red-405 bg-red-500/10 border border-red-500/20'
}

function fmtDur(h) {
  if (!h) return '—'
  const hrs = Math.floor(h); const min = Math.round((h - hrs) * 60)
  return min ? `${hrs}h ${min}m` : `${hrs}h`
}

// SVG chart — bars for duration, dots for energy
function SleepChart({ entries }) {
  if (!entries.length) return null
  const last14 = [...entries].reverse().slice(-14)
  const maxDur = Math.max(...last14.map(e => e.duration_hours || 0), 10)
  const W = 600, H = 160, PAD = 32, BAR_GAP = 4
  const barW = (W - PAD * 2) / last14.length - BAR_GAP

  return (
    <div className="overflow-x-auto scrollbar-thin">
      <svg viewBox={`0 0 ${W} ${H + 48}`} className="w-full min-w-[320px]" style={{ maxHeight: 220 }}>
        {/* Grid lines */}
        {[7, 8].map(h => {
          const y = PAD + H - (h / maxDur) * H
          return <line key={h} x1={PAD} x2={W - PAD} y1={y} y2={y} stroke="var(--border)" strokeDasharray="4,4" />
        })}
        <text x={PAD - 4} y={PAD + H - (7 / maxDur) * H + 4} fill="var(--text-muted)" fontSize="9" textAnchor="end" className="font-mono">7h</text>
        <text x={PAD - 4} y={PAD + H - (8 / maxDur) * H + 4} fill="var(--text-muted)" fontSize="9" textAnchor="end" className="font-mono">8h</text>

        {last14.map((entry, i) => {
          const x = PAD + i * (barW + BAR_GAP)
          const dur = entry.duration_hours || 0
          const barH = (dur / maxDur) * H
          const barY = PAD + H - barH
          const energy = entry.energy_level || 3
          const energyY = PAD + H - (energy / 5) * H
          const barFill = dur >= 7 ? 'url(#goodBarGrad)' : dur >= 6 ? '#eab308' : '#ef4444'
          const dotColors = ['','#ef4444','#f97316','#eab308','#10b981','#06b6d4']

          return (
            <g key={entry.id}>
              <defs>
                <linearGradient id="goodBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" />
                  <stop offset="100%" stopColor="#8b5cf6" />
                </linearGradient>
              </defs>
              {/* Bar */}
              <rect x={x} y={barY} width={barW} height={barH} rx="4" fill={barFill} opacity="0.8" />
              {/* Duration label */}
              {dur > 0 && <text x={x + barW / 2} y={barY - 4} fill="var(--text-secondary)" fontSize="8" textAnchor="middle" className="font-mono">{fmtDur(dur)}</text>}
              {/* Energy dot */}
              <circle cx={x + barW / 2} cy={energyY} r="4.5" fill={dotColors[energy]} stroke="var(--bg)" strokeWidth="1.5" />
              {/* Date label */}
              <text x={x + barW / 2} y={PAD + H + 16} fill="var(--text-muted)" fontSize="8" textAnchor="middle" className="font-mono">
                {entry.date?.slice(5)}
              </text>
            </g>
          )
        })}

        {/* Legend */}
        <g transform={`translate(${W - PAD - 100}, 8)`}>
          <rect width="10" height="10" rx="2" fill="var(--accent)" opacity="0.8" />
          <text x="14" y="8.5" fill="var(--text-secondary)" fontSize="8.5" className="font-semibold">≥7h sleep</text>
          <circle cx="5" cy="22" r="4.5" fill="#06b6d4" />
          <text x="14" y="25" fill="var(--text-secondary)" fontSize="8.5" className="font-semibold">energy</text>
        </g>
      </svg>
    </div>
  )
}

function LogModal({ onClose, onSave, editing }) {
  const today = new Date().toISOString().slice(0, 10)
  const [form, setForm] = useState(editing || {
    date: today, sleep_time: '23:00', wake_time: '07:00', energy_level: 3, notes: ''
  })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  // Auto-compute duration
  const autoSleepTime = form.sleep_time, autoWakeTime = form.wake_time
  let estDur = 0
  try {
    const [sh, sm] = autoSleepTime.split(':').map(Number)
    const [wh, wm] = autoWakeTime.split(':').map(Number)
    let sMin = sh * 60 + sm, wMin = wh * 60 + wm
    if (wMin <= sMin) wMin += 1440
    estDur = Math.round(((wMin - sMin) / 60) * 10) / 10
  } catch {}

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[1100] flex items-center justify-center p-4" onClick={onClose}>
      <div className="glass-l2 w-full max-w-md p-6 relative flex flex-col gap-4" onClick={e => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors border-none bg-transparent cursor-pointer">
          <X size={20} />
        </button>
        <h2 className="font-heading font-bold text-lg flex items-center gap-2 text-[var(--text)]">
          <Moon size={18} className="text-[var(--accent)]" /> {editing ? 'Edit Sleep Entry' : 'Log Sleep'}
        </h2>

        <div>
          <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block">Date (day you woke up)</label>
          <Input type="date" value={form.date} onChange={e => set('date', e.target.value)} className="w-full text-sm" />
        </div>

        <div className="flex gap-4">
          <div className="flex-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block flex items-center gap-1"><Moon size={12} className="text-[var(--text-muted)]" /> Sleep time</label>
            <Input type="time" value={form.sleep_time} onChange={e => set('sleep_time', e.target.value)} className="w-full text-sm cursor-pointer" />
          </div>
          <div className="flex-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block flex items-center gap-1"><Sun size={12} className="text-[var(--text-muted)]" /> Wake time</label>
            <Input type="time" value={form.wake_time} onChange={e => set('wake_time', e.target.value)} className="w-full text-sm cursor-pointer" />
          </div>
        </div>

        {estDur > 0 && (
          <div className={`text-center py-2.5 rounded-xl text-sm font-bold ${durColor(estDur)}`}>
            Estimated Sleep: {fmtDur(estDur)}
          </div>
        )}

        <div>
          <label className="text-xs font-semibold text-[var(--text-secondary)] mb-2 block">Morning energy</label>
          <div className="flex gap-2 justify-center">
            {[1,2,3,4,5].map(n => (
              <button key={n} onClick={() => set('energy_level', n)}
                className={`flex flex-col items-center gap-1 w-14 py-2.5 rounded-xl border-2 transition-all cursor-pointer
                  ${form.energy_level === n ? 'border-[var(--accent)] bg-[var(--accent-light)]' : 'border-[var(--border)] hover:border-[var(--text-muted)]'}`}>
                <span className="text-xl">{ENERGY_EMOJI[n]}</span>
                <span className="text-[9px] text-[var(--text-muted)] font-semibold">{ENERGY_LABEL[n]}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block">Notes (optional)</label>
          <Input as="textarea" value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} placeholder="e.g. woke up at 3am, had coffee late" className="w-full text-sm resize-none" />
        </div>

        <Button onClick={() => onSave(form)} variant="primary" className="w-full py-2.5 mt-2 flex items-center justify-center gap-2">
          <Check size={16} /> {editing ? 'Save Changes' : 'Log Sleep'}
        </Button>
      </div>
    </div>
  )
}

export default function SleepPage() {
  const [entries, setEntries]   = useState([])
  const [stats, setStats]       = useState(null)
  const [loading, setLoading]   = useState(true)
  const [showAdd, setShowAdd]   = useState(false)
  const [editing, setEditing]   = useState(null)

  const load = useCallback(async () => {
    try {
      const [e, s] = await Promise.all([api.getSleep(), api.getSleepStats()])
      setEntries(e); setStats(s)
    } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const save = async (form) => {
    if (editing) await api.updateSleep(editing.id, form)
    else await api.logSleep(form)
    setShowAdd(false); setEditing(null); load()
  }

  const del = async (id) => {
    if (!confirm('Delete this sleep entry?')) return
    await api.deleteSleep(id); load()
  }

  if (loading) return <div className="flex items-center justify-center h-64 text-[var(--text-secondary)] text-sm animate-pulse">Loading Sleep Tracker…</div>

  return (
    <PageTransition>
      <div className="space-y-6 max-w-6xl mx-auto pb-24">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
              <Moon size={26} className="text-[var(--accent)]" /> Sleep & Energy
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1 font-medium">Track sleep quality and morning energy — see what makes you productive 🌙</p>
          </div>
          <Button onClick={() => setShowAdd(true)} variant="primary" className="flex items-center gap-2 py-2">
            <Plus size={16} /> Log Sleep
          </Button>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Avg Sleep', value: fmtDur(stats.avg_duration), icon: Moon, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
              { label: 'Avg Energy', value: `${stats.avg_energy}/5 ${ENERGY_EMOJI[Math.round(stats.avg_energy)]}`, icon: Zap, color: 'text-yellow-405', bg: 'bg-yellow-500/10' },
              { label: '7h+ Streak', value: `${stats.streak_7h} nights`, icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
              { label: 'Total Logs', value: stats.total_entries, icon: Sun, color: 'text-orange-400', bg: 'bg-orange-500/10' },
            ].map(({ label, value, icon: Icon, color, bg }) => (
              <Card key={label} hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-2xl">
                <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-3`}>
                  <Icon size={18} className={color} />
                </div>
                <div className="text-xl font-bold text-[var(--text)]">{value}</div>
                <div className="text-xs text-[var(--text-secondary)] font-medium mt-0.5">{label}</div>
              </Card>
            ))}
          </div>
        )}

        {/* Chart */}
        {entries.length > 0 && (
          <Card hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-5 rounded-2xl">
            <h2 className="font-heading font-bold mb-4 text-sm flex items-center gap-2 text-[var(--text)]">
              <TrendingUp size={14} className="text-[var(--accent)]" /> Last 14 nights — sleep duration (bars) & energy (dots)
            </h2>
            <SleepChart entries={entries} />
          </Card>
        )}

        {/* Log list */}
        {entries.length === 0 ? (
          <Card hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-12 text-center text-[var(--text-secondary)]">
            <Moon size={40} className="mx-auto mb-3 opacity-30 text-[var(--accent)]" />
            <p className="text-sm font-semibold">No sleep logged yet. Start tracking to see your patterns!</p>
          </Card>
        ) : (
          <Card hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-0 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border)] text-xs font-semibold text-[var(--text-secondary)] grid grid-cols-[1fr_auto_auto_auto_auto] gap-4 bg-[var(--bg-2)]">
              <span>Date</span><span>Sleep Window</span><span>Duration</span><span>Energy</span><span>Actions</span>
            </div>
            <div className="divide-y divide-[var(--border)]/30">
              {entries.map(e => (
                <div key={e.id} className="px-5 py-3.5 grid grid-cols-[1fr_auto_auto_auto_auto] gap-4 items-center hover:bg-[var(--glass-hover)] transition-colors group">
                  <div>
                    <div className="text-sm font-bold text-[var(--text)]">{e.date}</div>
                    {e.notes && <div className="text-xs text-[var(--text-secondary)] truncate max-w-[200px] mt-0.5">{e.notes}</div>}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] font-mono">
                    {e.sleep_time && e.wake_time ? `${e.sleep_time} → ${e.wake_time}` : '—'}
                  </div>
                  <div className="text-xs font-bold text-center">
                    <span className={`px-2 py-0.5 rounded-md ${durColor(e.duration_hours)}`}>
                      {fmtDur(e.duration_hours)}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-center" title={ENERGY_LABEL[e.energy_level]}>
                    {ENERGY_EMOJI[e.energy_level]}
                  </div>
                  <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button onClick={() => { setEditing(e); setShowAdd(true) }} variant="ghost" className="!p-1.5 hover:bg-[var(--glass-hover)]" title="Edit">
                      <Moon size={12} className="text-foreground-muted hover:text-foreground" />
                    </Button>
                    <Button onClick={() => del(e.id)} variant="ghost" className="!p-1.5 hover:bg-rose-500/10 hover:text-rose-400" title="Delete">
                      <Trash2 size={12} className="text-foreground-muted hover:text-rose-400" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {showAdd && <LogModal onClose={() => { setShowAdd(false); setEditing(null) }} onSave={save} editing={editing} />}
      </div>
    </PageTransition>
  )
}
